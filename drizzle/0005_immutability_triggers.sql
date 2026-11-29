-- ADR-0003 / ADR-0009 backstop: once sealed, a Capsule and its content never change.
-- Raised as NOT_DRAFT so the API maps it to that code (ADR-0010).
CREATE FUNCTION capsules_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'draft' THEN
    RAISE EXCEPTION 'NOT_DRAFT' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER capsules_immutable BEFORE UPDATE ON capsules FOR EACH ROW EXECUTE FUNCTION capsules_immutable();
--> statement-breakpoint
-- Recipient name, email and is_self freeze at sealing; link columns stay writable for later linking.
CREATE FUNCTION capsule_recipients_frozen() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT status FROM capsules WHERE id = OLD.capsule_id) <> 'draft'
     AND (NEW.recipient_name, NEW.recipient_email, NEW.is_self, NEW.capsule_id) IS DISTINCT FROM (OLD.recipient_name, OLD.recipient_email, OLD.is_self, OLD.capsule_id) THEN
    RAISE EXCEPTION 'NOT_DRAFT' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER capsule_recipients_frozen BEFORE UPDATE ON capsule_recipients FOR EACH ROW EXECUTE FUNCTION capsule_recipients_frozen();
--> statement-breakpoint
-- Messages of a Sealed Capsule cannot be added or edited (deleting the whole Capsule still cascades).
CREATE FUNCTION messages_frozen() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT status FROM capsules WHERE id = NEW.capsule_id) <> 'draft' THEN
    RAISE EXCEPTION 'NOT_DRAFT' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER messages_frozen BEFORE INSERT OR UPDATE ON messages FOR EACH ROW EXECUTE FUNCTION messages_frozen();
