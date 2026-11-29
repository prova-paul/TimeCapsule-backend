-- At most 30 Photos per Capsule, race-free: the Capsule row is locked while counting.
-- Photos are added or edited only while the Capsule is a Draft (deleting the Capsule still cascades).
CREATE FUNCTION photos_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  capsule_status capsule_status;
BEGIN
  SELECT status INTO capsule_status FROM capsules WHERE id = NEW.capsule_id FOR UPDATE;
  IF capsule_status <> 'draft' THEN
    RAISE EXCEPTION 'NOT_DRAFT' USING ERRCODE = 'P0001';
  END IF;
  IF TG_OP = 'INSERT' AND (SELECT count(*) FROM photos WHERE capsule_id = NEW.capsule_id) >= 30 THEN
    RAISE EXCEPTION 'PHOTO_LIMIT_REACHED' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER photos_limit BEFORE INSERT OR UPDATE ON photos FOR EACH ROW EXECUTE FUNCTION photos_guard();
