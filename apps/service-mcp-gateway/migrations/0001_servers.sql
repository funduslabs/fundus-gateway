CREATE TABLE "mcp_gateway"."servers_server" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"url" text NOT NULL,
	"prefix" text NOT NULL,
	"owner_type" text NOT NULL,
	"owner_id" text NOT NULL,
	"credential_mode" text NOT NULL,
	"status" text NOT NULL,
	"discovery_next_step" text,
	"discovered_at" timestamp with time zone,
	"registered_by_type" text NOT NULL,
	"registered_by_id" text NOT NULL,
	"zed_token" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "servers_server_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "servers_server_owner_type" CHECK (owner_type in ('user', 'team')),
	CONSTRAINT "servers_server_credential_mode" CHECK (credential_mode in ('none', 'secret_reference', 'dynamic_secret', 'oauth_per_person')),
	CONSTRAINT "servers_server_status" CHECK (status in ('discovery_pending', 'pending_approval')),
	CONSTRAINT "servers_server_discovery_next_step" CHECK ((status = 'discovery_pending') = (discovery_next_step is not null))
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."servers_tool" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"server_id" text NOT NULL,
	"name" text NOT NULL,
	"exposed_name" text NOT NULL,
	"definition" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "servers_tool_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."servers_tool" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD CONSTRAINT "servers_tool_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "mcp_gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "servers_server_prefix" ON "mcp_gateway"."servers_server" USING btree ("tenant_id","prefix");--> statement-breakpoint
CREATE UNIQUE INDEX "servers_tool_name" ON "mcp_gateway"."servers_tool" USING btree ("tenant_id","server_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "servers_tool_exposed_name" ON "mcp_gateway"."servers_tool" USING btree ("tenant_id","exposed_name");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."servers_server" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."servers_tool" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));