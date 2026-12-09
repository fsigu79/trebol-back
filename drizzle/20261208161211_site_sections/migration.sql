CREATE TABLE "site_sections" (
	"key" varchar(100) PRIMARY KEY,
	"content" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
