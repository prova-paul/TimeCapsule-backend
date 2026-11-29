CREATE TYPE "public"."capsule_category" AS ENUM('personal', 'celebration', 'relationship', 'other');--> statement-breakpoint
CREATE TYPE "public"."capsule_status" AS ENUM('draft', 'sealed');--> statement-breakpoint
CREATE TABLE "capsules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"title" text,
	"category" "capsule_category",
	"custom_label" text,
	"cover_path" text,
	"opening_date" date,
	"unlock_at" timestamp with time zone,
	"capsule_time_zone" text,
	"status" "capsule_status" DEFAULT 'draft' NOT NULL,
	"sealed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ck_capsules__title__length" CHECK (char_length("capsules"."title") <= 80),
	CONSTRAINT "ck_capsules__custom_label__length" CHECK (char_length("capsules"."custom_label") <= 30),
	CONSTRAINT "ck_capsules__custom_label__only_other" CHECK ("capsules"."custom_label" is null or "capsules"."category" = 'other')
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"capsule_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"body" text NOT NULL,
	"ai_assisted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ck_messages__body__length" CHECK (char_length("messages"."body") <= 10000)
);
--> statement-breakpoint
ALTER TABLE "capsules" ADD CONSTRAINT "capsules_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_capsule_id_capsules_id_fk" FOREIGN KEY ("capsule_id") REFERENCES "public"."capsules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_author_id_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "capsules_owner_id_idx" ON "capsules" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "capsules_status_unlock_at_idx" ON "capsules" USING btree ("status","unlock_at");--> statement-breakpoint
CREATE INDEX "messages_capsule_id_idx" ON "messages" USING btree ("capsule_id");