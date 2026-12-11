CREATE TABLE "quote_request_items" (
	"quote_request_id" uuid,
	"position" integer,
	"product_id" uuid,
	"product_name" varchar(120) NOT NULL,
	"product_slug" varchar(120) NOT NULL,
	"category_name" varchar(60),
	CONSTRAINT "quote_request_items_pkey" PRIMARY KEY("quote_request_id","position")
);
--> statement-breakpoint
CREATE TABLE "quote_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"first_name" varchar(80) NOT NULL,
	"last_name" varchar(80) NOT NULL,
	"company" varchar(120),
	"email" varchar(254) NOT NULL,
	"country" varchar(2) NOT NULL,
	"phone" varchar(16) NOT NULL,
	"imports_from_ecuador" boolean NOT NULL,
	"message" text,
	"status" varchar(20) DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quote_requests_status_check" CHECK ("status" in ('new', 'in_progress', 'closed'))
);
--> statement-breakpoint
CREATE INDEX "quote_request_items_product_idx" ON "quote_request_items" ("product_id");--> statement-breakpoint
CREATE INDEX "quote_requests_created_at_idx" ON "quote_requests" ("created_at");--> statement-breakpoint
CREATE INDEX "quote_requests_status_created_at_idx" ON "quote_requests" ("status","created_at");--> statement-breakpoint
ALTER TABLE "quote_request_items" ADD CONSTRAINT "quote_request_items_quote_request_id_quote_requests_id_fkey" FOREIGN KEY ("quote_request_id") REFERENCES "quote_requests"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "quote_request_items" ADD CONSTRAINT "quote_request_items_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;