CREATE TABLE "mcp_gateway"."connections_authorization" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"state_id" text NOT NULL,
	"principal_id" text NOT NULL,
	"server_id" text NOT NULL,
	"server_url" text NOT NULL,
	"configured_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connections_authorization_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_authorization" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."connections_authorization" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."connections_connection" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"principal_id" text NOT NULL,
	"server_id" text NOT NULL,
	"server_url" text NOT NULL,
	"issuer" text NOT NULL,
	"client_id" text NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text,
	"expires_at" timestamp with time zone,
	"scopes" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connections_connection_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_connection" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."connections_connection" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."connections_target" (
	"tenant_id" text NOT NULL,
	"server_id" text NOT NULL,
	"server_url" text NOT NULL,
	"configured_at" timestamp with time zone,
	"redirect_uri" text NOT NULL,
	"target" jsonb NOT NULL,
	"client" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connections_target_tenant_id_server_id_pk" PRIMARY KEY("tenant_id","server_id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_target" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."connections_target" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "oauth_issuer" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "oauth_client_id" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "oauth_client_secret_reference" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "oauth_client_auth_method" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "oauth_scopes" text[];--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_authorization" ADD CONSTRAINT "connections_authorization_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "mcp_gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_connection" ADD CONSTRAINT "connections_connection_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "mcp_gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_target" ADD CONSTRAINT "connections_target_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "mcp_gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "connections_authorization_state" ON "mcp_gateway"."connections_authorization" USING btree ("tenant_id","state_id");--> statement-breakpoint
CREATE INDEX "connections_authorization_expiry" ON "mcp_gateway"."connections_authorization" USING btree ("tenant_id","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "connections_connection_person_server" ON "mcp_gateway"."connections_connection" USING btree ("tenant_id","principal_id","server_id");--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_oauth" CHECK (credential_mode = 'oauth_per_person' or (oauth_issuer is null and oauth_client_id is null and oauth_scopes is null));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_oauth_client" CHECK ((oauth_client_id is null) = (oauth_client_auth_method is null) and (oauth_client_auth_method is null or oauth_client_auth_method in ('client_secret_basic', 'client_secret_post', 'none')) and (coalesce(oauth_client_auth_method, 'none') = 'none') = (oauth_client_secret_reference is null));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."connections_authorization" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."connections_connection" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."connections_target" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));