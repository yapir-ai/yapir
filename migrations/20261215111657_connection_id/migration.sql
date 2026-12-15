ALTER TABLE "connection" ADD COLUMN "id" uuid;--> statement-breakpoint
UPDATE "connection" SET "id" = gen_random_uuid();--> statement-breakpoint
ALTER TABLE "connection" ALTER COLUMN "id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "connection" DROP CONSTRAINT "connection_pkey";--> statement-breakpoint
ALTER TABLE "connection" ADD PRIMARY KEY ("id");--> statement-breakpoint
CREATE UNIQUE INDEX "connection_type_index" ON "connection" ("type");
