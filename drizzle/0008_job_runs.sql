CREATE TABLE "job_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_name" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"succeeded" boolean
);
--> statement-breakpoint
CREATE INDEX "job_runs_job_name_finished_at_idx" ON "job_runs" USING btree ("job_name","finished_at");