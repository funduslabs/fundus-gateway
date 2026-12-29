CREATE TABLE "gateway"."audit_tool_call_totals" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"day" date NOT NULL,
	"people_digest" text,
	"successful" bigint,
	"failed" bigint,
	"blocked" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_tool_call_totals_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "audit_tool_call_totals_day" UNIQUE("tenant_id","day"),
	CONSTRAINT "audit_tool_call_totals_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "audit_tool_call_totals_withheld" CHECK (num_nulls(people_digest, successful, failed, blocked) in (0, 4))
);
--> statement-breakpoint
ALTER TABLE "gateway"."audit_tool_call_totals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."audit_tool_call_totals" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."audit_tool_call_totals" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
