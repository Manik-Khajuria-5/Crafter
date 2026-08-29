ALTER TABLE "snapshots" ADD COLUMN "summary" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "snapshots" ADD COLUMN "files_changed" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "snapshots" ADD COLUMN "bytes" integer;--> statement-breakpoint
ALTER TABLE "snapshots" ADD COLUMN "pruned_at" timestamp with time zone;