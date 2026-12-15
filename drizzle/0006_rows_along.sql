ALTER TABLE "plantings" ADD COLUMN "start_cm" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "plantings" ADD COLUMN "length_cm" integer;--> statement-breakpoint
ALTER TABLE "plantings" ADD COLUMN "row_spacing_cm" smallint;