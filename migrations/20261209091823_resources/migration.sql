CREATE TYPE "resource_activity_type" AS ENUM('opened', 'approved', 'changes_requested', 'commented', 'merged', 'closed', 'reopened');--> statement-breakpoint
CREATE TYPE "resource_state" AS ENUM('open', 'merged', 'closed');--> statement-breakpoint
CREATE TYPE "resource_type" AS ENUM('issue', 'change_request');--> statement-breakpoint
CREATE TABLE "resource_activity" (
	"id" uuid PRIMARY KEY,
	"resource_id" uuid NOT NULL,
	"event_id" text NOT NULL,
	"type" "resource_activity_type" NOT NULL,
	"actor" jsonb,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "resource_activity_resource_id_event_id_unique" UNIQUE("resource_id","event_id")
);
--> statement-breakpoint
CREATE TABLE "resource" (
	"id" uuid PRIMARY KEY,
	"integration" text NOT NULL,
	"host" text NOT NULL,
	"kind" text NOT NULL,
	"external_id" text NOT NULL,
	"type" "resource_type" NOT NULL,
	"repository_id" uuid NOT NULL,
	"state" "resource_state" NOT NULL,
	"presentation" jsonb NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "resource_integration_host_kind_external_id_unique" UNIQUE("integration","host","kind","external_id")
);
--> statement-breakpoint
CREATE INDEX "task_association_integration_host_kind_external_id_index" ON "task_association" ("integration","host","kind","external_id");--> statement-breakpoint
ALTER TABLE "resource_activity" ADD CONSTRAINT "resource_activity_resource_id_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "resource"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "resource" ADD CONSTRAINT "resource_repository_id_repository_id_fkey" FOREIGN KEY ("repository_id") REFERENCES "repository"("id");