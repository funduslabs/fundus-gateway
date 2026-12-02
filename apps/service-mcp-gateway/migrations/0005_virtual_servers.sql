CREATE TABLE "mcp_gateway"."virtual_servers_server" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "virtual_servers_server_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."virtual_servers_server" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."virtual_servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."virtual_servers_tool" (
	"tenant_id" text NOT NULL,
	"virtual_server_id" text NOT NULL,
	"tool_id" text NOT NULL,
	"server_id" text NOT NULL,
	"name" text NOT NULL,
	"exposed_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "virtual_servers_tool_tenant_id_virtual_server_id_tool_id_pk" PRIMARY KEY("tenant_id","virtual_server_id","tool_id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."virtual_servers_tool" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."virtual_servers_tool" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."virtual_servers_tool" ADD CONSTRAINT "virtual_servers_tool_virtual_server" FOREIGN KEY ("tenant_id","virtual_server_id") REFERENCES "mcp_gateway"."virtual_servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "virtual_servers_server_slug" ON "mcp_gateway"."virtual_servers_server" USING btree ("tenant_id","slug");--> statement-breakpoint
CREATE INDEX "virtual_servers_server_created" ON "mcp_gateway"."virtual_servers_server" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "virtual_servers_tool_exposed_name" ON "mcp_gateway"."virtual_servers_tool" USING btree ("tenant_id","virtual_server_id","exposed_name");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."virtual_servers_server" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."virtual_servers_tool" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));