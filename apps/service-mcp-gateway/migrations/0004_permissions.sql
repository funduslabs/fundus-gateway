CREATE TABLE "mcp_gateway"."permissions_grant" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"server_id" text NOT NULL,
	"tool_id" text,
	"access" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"include_subteams" boolean NOT NULL,
	"granted_by_type" text NOT NULL,
	"granted_by_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "permissions_grant_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "permissions_grant_relationship" UNIQUE NULLS NOT DISTINCT("tenant_id","server_id","tool_id","access","subject_type","subject_id","include_subteams"),
	CONSTRAINT "permissions_grant_access" CHECK (access in ('tools', 'prompts', 'resources', 'sampling')),
	CONSTRAINT "permissions_grant_tool_access" CHECK (tool_id is null or access = 'tools'),
	CONSTRAINT "permissions_grant_subject_type" CHECK (subject_type in ('user', 'service_account', 'team')),
	CONSTRAINT "permissions_grant_subteams" CHECK (subject_type = 'team' or not include_subteams)
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."permissions_grant" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."permissions_grant" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."permissions_grant" ADD CONSTRAINT "permissions_grant_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "mcp_gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."permissions_grant" ADD CONSTRAINT "permissions_grant_tool" FOREIGN KEY ("tenant_id","tool_id") REFERENCES "mcp_gateway"."servers_tool"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."permissions_grant" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));