CREATE TABLE "mcp_gateway"."secrets_data_key" (
	"tenant_id" text NOT NULL,
	"version" integer NOT NULL,
	"wrapped_key" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "secrets_data_key_tenant_id_version_pk" PRIMARY KEY("tenant_id","version")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."secrets_data_key" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner.
ALTER TABLE "mcp_gateway"."secrets_data_key" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_credential_mode";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_credential_injection";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "credential_secret" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_credential_secret" CHECK (credential_secret is null or credential_mode = 'stored_secret');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_credential_mode" CHECK (credential_mode in ('none', 'secret_reference', 'dynamic_secret', 'stored_secret', 'oauth_per_person'));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_credential_injection" CHECK ((credential_reference is null and credential_secret is null) = (credential_injection is null) and (credential_injection is null or credential_injection in ('authorization_bearer', 'header')) and (coalesce(credential_injection, '') = 'header') = (credential_header_name is not null));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."secrets_data_key" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "data_key_rewrap" ON "mcp_gateway"."secrets_data_key" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.data_key_rewrap', true) = 'on');