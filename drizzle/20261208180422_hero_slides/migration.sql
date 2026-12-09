CREATE TABLE "hero_slides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"position" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"title" varchar(120) NOT NULL,
	"text" varchar(400) NOT NULL,
	"primary_cta_label" varchar(40) NOT NULL,
	"primary_cta_href" varchar(500) NOT NULL,
	"secondary_cta_label" varchar(40) NOT NULL,
	"secondary_cta_href" varchar(500) NOT NULL,
	"image_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "hero_slides_position_idx" ON "hero_slides" ("position");--> statement-breakpoint
-- El hero único (site_sections 'home.hero') pasa a ser el primer slide, con su imagen.
INSERT INTO "hero_slides" ("position", "title", "text", "primary_cta_label", "primary_cta_href", "secondary_cta_label", "secondary_cta_href", "image_key")
SELECT 0,
	left(coalesce(content->>'title', 'An Ecuadorian Rose Farm Since 1997'), 120),
	left(coalesce(content->>'text', 'Roses, flowers and greenery grown near Cuenca and selected for quality, freshness and consistency.'), 400),
	left(coalesce(content->'primaryCta'->>'label', 'Explore Products'), 40),
	left(coalesce(content->'primaryCta'->>'href', '#product-lines'), 500),
	left(coalesce(content->'secondaryCta'->>'label', 'Request a quote'), 40),
	left(coalesce(content->'secondaryCta'->>'href', '#closing'), 500),
	content->>'imageKey'
FROM "site_sections" WHERE "key" = 'home.hero';
--> statement-breakpoint
-- Sin hero guardado: el contenido actual del sitio queda como primer slide.
INSERT INTO "hero_slides" ("position", "title", "text", "primary_cta_label", "primary_cta_href", "secondary_cta_label", "secondary_cta_href")
SELECT 0, 'An Ecuadorian Rose Farm Since 1997',
	'Roses, flowers and greenery grown near Cuenca and selected for quality, freshness and consistency.',
	'Explore Products', '#product-lines', 'Request a quote', '#closing'
WHERE NOT EXISTS (SELECT 1 FROM "hero_slides");
--> statement-breakpoint
DELETE FROM "site_sections" WHERE "key" = 'home.hero';
