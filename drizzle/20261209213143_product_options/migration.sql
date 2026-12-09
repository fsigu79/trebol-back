CREATE TABLE "box_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" varchar(40) NOT NULL,
	"detail" varchar(60),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "colors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" varchar(40) NOT NULL,
	"hex" varchar(7) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_boxes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"product_id" uuid NOT NULL,
	"box_type_id" uuid NOT NULL,
	"stems_per_box" integer NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_colors" (
	"product_id" uuid,
	"color_id" uuid,
	"position" integer NOT NULL,
	CONSTRAINT "product_colors_pkey" PRIMARY KEY("product_id","color_id")
);
--> statement-breakpoint
CREATE TABLE "product_stem_lengths" (
	"product_id" uuid,
	"stem_length_id" uuid,
	"position" integer NOT NULL,
	CONSTRAINT "product_stem_lengths_pkey" PRIMARY KEY("product_id","stem_length_id")
);
--> statement-breakpoint
CREATE TABLE "stem_lengths" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"label" varchar(40) NOT NULL,
	"detail" varchar(60),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "box_types_name_lower_idx" ON "box_types" (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "colors_name_lower_idx" ON "colors" (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "product_boxes_product_box_stems_idx" ON "product_boxes" ("product_id","box_type_id","stems_per_box");--> statement-breakpoint
CREATE INDEX "product_boxes_box_type_idx" ON "product_boxes" ("box_type_id");--> statement-breakpoint
CREATE INDEX "product_colors_color_idx" ON "product_colors" ("color_id");--> statement-breakpoint
CREATE INDEX "product_stem_lengths_stem_length_idx" ON "product_stem_lengths" ("stem_length_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stem_lengths_label_lower_idx" ON "stem_lengths" (lower("label"));--> statement-breakpoint
ALTER TABLE "product_boxes" ADD CONSTRAINT "product_boxes_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product_boxes" ADD CONSTRAINT "product_boxes_box_type_id_box_types_id_fkey" FOREIGN KEY ("box_type_id") REFERENCES "box_types"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "product_colors" ADD CONSTRAINT "product_colors_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product_colors" ADD CONSTRAINT "product_colors_color_id_colors_id_fkey" FOREIGN KEY ("color_id") REFERENCES "colors"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "product_stem_lengths" ADD CONSTRAINT "product_stem_lengths_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product_stem_lengths" ADD CONSTRAINT "product_stem_lengths_stem_length_id_stem_lengths_id_fkey" FOREIGN KEY ("stem_length_id") REFERENCES "stem_lengths"("id") ON DELETE RESTRICT;