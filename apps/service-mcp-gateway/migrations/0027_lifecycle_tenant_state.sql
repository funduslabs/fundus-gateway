-- FUN-178: the state of a tenant and of its gateway as the platform's events report it, which pauses and resumes the
-- tenant's definition checks.
CREATE TABLE "mcp_gateway"."lifecycle_tenant_state" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"tenant_status" text,
	"tenant_status_at" timestamp with time zone,
	"product_enabled" boolean,
	"product_enabled_at" timestamp with time zone,
	CONSTRAINT "lifecycle_tenant_state_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "lifecycle_tenant_state_id_is_tenant" CHECK (id = tenant_id)
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."lifecycle_tenant_state" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."lifecycle_tenant_state" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."lifecycle_tenant_state" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));