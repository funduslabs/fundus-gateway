CREATE TABLE "mcp_gateway"."tenant_purge" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"data_retained_until" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"lease_token" text NOT NULL,
	"leased_until" timestamp with time zone NOT NULL,
	CONSTRAINT "tenant_purge_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "tenant_purge_id_is_tenant" CHECK (id = tenant_id)
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."tenant_purge" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."tenant_purge" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."lifecycle_delivery" (
	"tenant_id" text NOT NULL,
	"webhook_id" text NOT NULL,
	"event_type" text NOT NULL,
	"handled_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lifecycle_delivery_tenant_id_webhook_id_pk" PRIMARY KEY("tenant_id","webhook_id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."lifecycle_delivery" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."lifecycle_delivery" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."lifecycle_license" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"access" boolean NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lifecycle_license_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "lifecycle_license_id_is_tenant" CHECK (id = tenant_id)
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."lifecycle_license" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."lifecycle_license" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_definition_check" ADD COLUMN "paused" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "lifecycle_delivery_handled" ON "mcp_gateway"."lifecycle_delivery" USING btree ("tenant_id","handled_at");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."tenant_purge" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."lifecycle_delivery" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."lifecycle_license" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));