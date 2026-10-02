CREATE TYPE "public"."publication_action" AS ENUM('publish', 'unpublish');--> statement-breakpoint
CREATE TYPE "public"."publication_status" AS ENUM('PENDING', 'SUCCEEDED', 'FAILED');--> statement-breakpoint
CREATE TABLE "publications" (
	"project_id" uuid PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"action" "publication_action" NOT NULL,
	"status" "publication_status" DEFAULT 'PENDING' NOT NULL,
	"operation_id" uuid NOT NULL,
	"error" text,
	"live_slug" text,
	"url" text,
	"deployment_id" text,
	"published_at" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publications_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "publications" ADD CONSTRAINT "publications_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;