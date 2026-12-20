ALTER TYPE "public"."pay_method" ADD VALUE 'convention';--> statement-breakpoint
CREATE TABLE "convention_statements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clinic_id" uuid NOT NULL,
	"convention_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"period" text NOT NULL,
	"total" integer NOT NULL,
	"organism_total" integer NOT NULL,
	"lines" jsonb NOT NULL,
	"status" text DEFAULT 'issued' NOT NULL,
	"paid_at" timestamp with time zone,
	"paid_ref" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conventions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clinic_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'company' NOT NULL,
	"contact" text,
	"discount_pct" integer DEFAULT 0 NOT NULL,
	"coverage_pct" integer DEFAULT 0 NOT NULL,
	"annual_ceiling" integer,
	"active" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "patients" ADD COLUMN "convention_id" uuid;--> statement-breakpoint
ALTER TABLE "patients" ADD COLUMN "member_no" text;--> statement-breakpoint
ALTER TABLE "treatments" ADD COLUMN "convention_statement_id" uuid;--> statement-breakpoint
ALTER TABLE "convention_statements" ADD CONSTRAINT "convention_statements_clinic_id_clinics_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convention_statements" ADD CONSTRAINT "convention_statements_convention_id_conventions_id_fk" FOREIGN KEY ("convention_id") REFERENCES "public"."conventions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convention_statements" ADD CONSTRAINT "convention_statements_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conventions" ADD CONSTRAINT "conventions_clinic_id_clinics_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conv_stmt_no_uq" ON "convention_statements" USING btree ("clinic_id","number");--> statement-breakpoint
CREATE INDEX "conv_stmt_conv_idx" ON "convention_statements" USING btree ("convention_id");--> statement-breakpoint
CREATE INDEX "conv_clinic_idx" ON "conventions" USING btree ("clinic_id");--> statement-breakpoint
ALTER TABLE "patients" ADD CONSTRAINT "patients_convention_id_conventions_id_fk" FOREIGN KEY ("convention_id") REFERENCES "public"."conventions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "treatments" ADD CONSTRAINT "treatments_convention_statement_id_convention_statements_id_fk" FOREIGN KEY ("convention_statement_id") REFERENCES "public"."convention_statements"("id") ON DELETE set null ON UPDATE no action;