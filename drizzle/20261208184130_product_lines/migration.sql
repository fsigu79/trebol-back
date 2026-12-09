CREATE TABLE "product_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"position" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"name" varchar(60) NOT NULL,
	"href" varchar(500) NOT NULL,
	"link_label" varchar(40) NOT NULL,
	"image_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "product_lines_position_idx" ON "product_lines" ("position");--> statement-breakpoint
-- Las 4 líneas que hoy muestra el sitio, como punto de partida (sin imagen: el sitio usa la suya).
INSERT INTO "product_lines" ("position", "name", "href", "link_label") VALUES
	(0, 'Fresh-Cut Roses', '#product-lines', 'View products'),
	(1, 'Tinted Roses', '#product-lines', 'View products'),
	(2, 'Bouquets', '#product-lines', 'View products'),
	(3, 'Flowers & Greenery', '#product-lines', 'View products');
