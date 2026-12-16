CREATE TABLE "push_subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "vapid_public_key" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "vapid_private_key" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "push_tasks_sent" date;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "push_frost_sent" date;--> statement-breakpoint
ALTER TABLE "shopping_items" ADD COLUMN "in_stock" boolean DEFAULT false NOT NULL;