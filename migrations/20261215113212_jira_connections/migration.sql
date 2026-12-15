ALTER TABLE "connection" ADD COLUMN "id" uuid;--> statement-breakpoint
UPDATE "connection" SET "id" = gen_random_uuid();--> statement-breakpoint
ALTER TABLE "connection" DROP CONSTRAINT "connection_pkey";--> statement-breakpoint
ALTER TABLE "connection" ADD PRIMARY KEY ("id");--> statement-breakpoint
UPDATE "connection" SET "settings" = jsonb_set("settings", '{url}', to_jsonb(lower(substring("settings"->>'url' from '^[A-Za-z]+://[^/?#]+')))) WHERE "type" = 'jira';--> statement-breakpoint
CREATE UNIQUE INDEX "connection_type_index" ON "connection" ("type") WHERE "type" <> 'jira';--> statement-breakpoint
CREATE UNIQUE INDEX "connection_jira_site_index" ON "connection" (("settings"->>'url')) WHERE "type" = 'jira';--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "jira_connection_id" uuid;--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_jira_connection_id_connection_id_fkey" FOREIGN KEY ("jira_connection_id") REFERENCES "connection"("id") ON DELETE SET NULL;--> statement-breakpoint
UPDATE "project" SET "jira_connection_id" = (SELECT "id" FROM "connection" WHERE "type" = 'jira');--> statement-breakpoint
UPDATE "task_event" SET "notification" = jsonb_set("notification", '{data,issue,self}', to_jsonb("connection"."settings"->>'url' || '/rest/api/2/issue/' || ("task_event"."notification"->'data'->'issue'->>'id'))) FROM "connection" WHERE "connection"."type" = 'jira' AND "task_event"."notification"->>'type' LIKE 'jira.%';
