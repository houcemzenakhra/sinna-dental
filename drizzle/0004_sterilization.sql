CREATE TABLE "steri_cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clinic_id" uuid NOT NULL,
	"cycle_no" integer NOT NULL,
	"sterilizer" text NOT NULL,
	"program" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"indicator" text,
	"notes" text,
	"operator_id" uuid,
	"released_by" uuid,
	"released_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "steri_packs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clinic_id" uuid NOT NULL,
	"cycle_id" uuid NOT NULL,
	"code" text NOT NULL,
	"contents" text NOT NULL,
	"expires_on" date NOT NULL,
	"used_at" timestamp with time zone,
	"used_patient_id" uuid,
	"used_by" uuid
);
--> statement-breakpoint
ALTER TABLE "steri_cycles" ADD CONSTRAINT "steri_cycles_clinic_id_clinics_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steri_cycles" ADD CONSTRAINT "steri_cycles_operator_id_users_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steri_cycles" ADD CONSTRAINT "steri_cycles_released_by_users_id_fk" FOREIGN KEY ("released_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steri_packs" ADD CONSTRAINT "steri_packs_clinic_id_clinics_id_fk" FOREIGN KEY ("clinic_id") REFERENCES "public"."clinics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steri_packs" ADD CONSTRAINT "steri_packs_cycle_id_steri_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."steri_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steri_packs" ADD CONSTRAINT "steri_packs_used_patient_id_patients_id_fk" FOREIGN KEY ("used_patient_id") REFERENCES "public"."patients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steri_packs" ADD CONSTRAINT "steri_packs_used_by_users_id_fk" FOREIGN KEY ("used_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "steri_cycle_no_uq" ON "steri_cycles" USING btree ("clinic_id","cycle_no");--> statement-breakpoint
CREATE UNIQUE INDEX "steri_pack_code_uq" ON "steri_packs" USING btree ("clinic_id","code");--> statement-breakpoint
CREATE INDEX "steri_pack_patient_idx" ON "steri_packs" USING btree ("clinic_id","used_patient_id");