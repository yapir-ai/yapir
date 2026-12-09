ALTER TABLE "resource" ADD COLUMN "updated_at" timestamp with time zone;--> statement-breakpoint
UPDATE "resource" SET "updated_at" = "created_at";--> statement-breakpoint
ALTER TABLE "resource" ALTER COLUMN "updated_at" SET NOT NULL;
