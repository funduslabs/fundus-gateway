CREATE TABLE "mcp_gateway"."kill_switches_switch" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"scope" text NOT NULL,
	"server_id" text,
	"tool_id" text,
	"person_type" text,
	"person_id" text,
	"reason" text NOT NULL,
	"triggered_by_type" text NOT NULL,
	"triggered_by_id" text NOT NULL,
	"triggered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"release_reason" text,
	"released_by_type" text,
	"released_by_id" text,
	"released_at" timestamp with time zone,
	"release_applied_at" timestamp with time zone,
	CONSTRAINT "kill_switches_switch_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "kill_switches_switch_target_shape" CHECK ((scope = 'server' and server_id is not null and tool_id is null and person_id is null and person_type is null)
        or (scope = 'tool' and server_id is not null and tool_id is not null and person_id is null and person_type is null)
        or (scope = 'person' and server_id is null and tool_id is null and person_id is not null and person_type in ('user', 'service_account'))),
	CONSTRAINT "kill_switches_switch_release" CHECK ((released_at is null and release_reason is null and released_by_type is null and released_by_id is null and release_applied_at is null)
        or (released_at is not null and release_reason is not null and released_by_type is not null and released_by_id is not null))
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."kill_switches_switch" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."kill_switches_switch" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."kill_switches_switch" ADD CONSTRAINT "kill_switches_switch_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "mcp_gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."kill_switches_switch" ADD CONSTRAINT "kill_switches_switch_tool" FOREIGN KEY ("tenant_id","tool_id") REFERENCES "mcp_gateway"."servers_tool"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "kill_switches_switch_target" ON "mcp_gateway"."kill_switches_switch" USING btree ("tenant_id",coalesce("tool_id", "server_id", "person_id")) WHERE release_applied_at is null;--> statement-breakpoint
CREATE INDEX "kill_switches_switch_in_effect" ON "mcp_gateway"."kill_switches_switch" USING btree ("tenant_id","server_id") WHERE release_applied_at is null;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."kill_switches_switch" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));