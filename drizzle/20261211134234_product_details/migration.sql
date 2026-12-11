CREATE TABLE "product_specs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"product_id" uuid NOT NULL,
	"label" varchar(60) NOT NULL,
	"value" varchar(120) NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
-- El slug se agrega primero sin NOT NULL: los productos existentes lo reciben de su nombre.
ALTER TABLE "products" ADD COLUMN "slug" varchar(120);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "subtitle" varchar(160);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "description" text;--> statement-breakpoint
-- Misma regla que slugify() del dominio: minúsculas, sin tildes, '&' -> ' and ',
-- lo que no sea letra o número -> '-', sin guiones en los extremos (vacío -> 'producto').
-- Repetidos: el primero (por posición) se queda la base; los demás, base-2, base-3…
WITH base AS (
	SELECT
		"id",
		"position",
		"created_at",
		coalesce(
			nullif(
				trim(BOTH '-' FROM left(trim(BOTH '-' FROM regexp_replace(
					replace(
						translate(
							lower("name"),
							'áàâäãåāéèêëēíìîïīóòôöõøōúùûüūýÿñç',
							'aaaaaaaeeeeeiiiiiooooooouuuuuyync'
						),
						'&', ' and '
					),
					'[^a-z0-9]+', '-', 'g'
				)), 120)),
				''
			),
			'producto'
		) AS "slug"
	FROM "products"
),
numbered AS (
	SELECT
		"id",
		"slug",
		row_number() OVER (PARTITION BY "slug" ORDER BY "position", "created_at", "id") AS "n"
	FROM base
)
UPDATE "products" p
SET "slug" = CASE
	WHEN numbered."n" = 1 THEN numbered."slug"
	ELSE trim(TRAILING '-' FROM left(numbered."slug", 120 - length('-' || numbered."n"))) || '-' || numbered."n"
END
FROM numbered
WHERE p."id" = numbered."id";--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "product_specs_product_position_idx" ON "product_specs" ("product_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "products_slug_idx" ON "products" ("slug");--> statement-breakpoint
ALTER TABLE "product_specs" ADD CONSTRAINT "product_specs_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;
