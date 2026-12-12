CREATE INDEX "automation_project_id_index" ON "automation" ("project_id");--> statement-breakpoint
CREATE INDEX "effect_created_at_index" ON "effect" ("created_at");--> statement-breakpoint
CREATE INDEX "execution_queued_at_index" ON "execution" ("queued_at");--> statement-breakpoint
CREATE INDEX "execution_outcome_id_index" ON "execution" ("outcome","id");--> statement-breakpoint
CREATE INDEX "task_automation_id_state_changed_at_index" ON "task" ("automation_id","state_changed_at");--> statement-breakpoint
CREATE INDEX "task_state_state_changed_at_index" ON "task" ("state","state_changed_at");