CREATE TYPE "public"."access_tier" AS ENUM('member', 'guest', 'trial');--> statement-breakpoint
CREATE TABLE "access_grants" (
	"user_id" text PRIMARY KEY NOT NULL,
	"tier" "access_tier" NOT NULL,
	"step_limit" integer NOT NULL,
	"steps_used" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invites" (
	"email" text PRIMARY KEY NOT NULL,
	"tier" "access_tier" DEFAULT 'member' NOT NULL,
	"step_limit" integer NOT NULL,
	"access_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;