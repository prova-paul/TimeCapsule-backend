CREATE TABLE "photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"capsule_id" uuid NOT NULL,
	"uploader_id" uuid NOT NULL,
	"storage_path" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"caption" text,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photos_storage_path_unique" UNIQUE("storage_path"),
	CONSTRAINT "ck_photos__mime_type__allowed" CHECK ("photos"."mime_type" in ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "ck_photos__size_bytes__max" CHECK ("photos"."size_bytes" between 1 and 10485760),
	CONSTRAINT "ck_photos__caption__length" CHECK (char_length("photos"."caption") <= 150),
	CONSTRAINT "ck_photos__description__length" CHECK (char_length("photos"."description") <= 500)
);
--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_capsule_id_capsules_id_fk" FOREIGN KEY ("capsule_id") REFERENCES "public"."capsules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_uploader_id_profiles_id_fk" FOREIGN KEY ("uploader_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "photos_capsule_id_idx" ON "photos" USING btree ("capsule_id");