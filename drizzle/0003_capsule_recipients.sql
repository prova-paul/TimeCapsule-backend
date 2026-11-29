CREATE TABLE "capsule_recipients" (
	"capsule_id" uuid PRIMARY KEY NOT NULL,
	"recipient_name" text NOT NULL,
	"recipient_email" text NOT NULL,
	"recipient_user_id" uuid,
	"linked_at" timestamp with time zone,
	"is_self" boolean DEFAULT false NOT NULL,
	"first_opened_at" timestamp with time zone,
	CONSTRAINT "ck_capsule_recipients__recipient_name__length" CHECK (char_length("capsule_recipients"."recipient_name") between 1 and 80),
	CONSTRAINT "ck_capsule_recipients__recipient_email__normalised" CHECK ("capsule_recipients"."recipient_email" = lower(btrim("capsule_recipients"."recipient_email")))
);
--> statement-breakpoint
ALTER TABLE "capsule_recipients" ADD CONSTRAINT "capsule_recipients_capsule_id_capsules_id_fk" FOREIGN KEY ("capsule_id") REFERENCES "public"."capsules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capsule_recipients" ADD CONSTRAINT "capsule_recipients_recipient_user_id_profiles_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "capsule_recipients_recipient_user_id_idx" ON "capsule_recipients" USING btree ("recipient_user_id");--> statement-breakpoint
CREATE INDEX "capsule_recipients_recipient_email_idx" ON "capsule_recipients" USING btree ("recipient_email");