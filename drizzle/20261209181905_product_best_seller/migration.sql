ALTER TABLE "products" ADD COLUMN "is_best_seller" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Hasta ahora todo producto activo salía en "Best Sellers": se conserva lo que muestra el sitio.
UPDATE "products" SET "is_best_seller" = "is_active";
