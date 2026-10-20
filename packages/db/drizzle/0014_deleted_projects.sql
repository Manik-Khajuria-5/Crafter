CREATE TABLE "deleted_projects" (
	"project_id" uuid PRIMARY KEY NOT NULL,
	"sandbox_id" text,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL
);
