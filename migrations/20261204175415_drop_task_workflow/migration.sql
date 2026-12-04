DROP TABLE "workflow";--> statement-breakpoint
ALTER TABLE "task" DROP CONSTRAINT "task_active_attempt";--> statement-breakpoint
ALTER TABLE "task" DROP COLUMN "active_execution_id";