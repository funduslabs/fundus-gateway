ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_credential_secret";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_credential_mode";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_credential_injection";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_oauth_client";--> statement-breakpoint
-- Added by hand (FUN-332): credentials are secrets of the platform now, and the gateway keeps none of its own. A server
-- whose secret it stored, or that names a vault, is left without a credential until somebody chooses a secret of the
-- platform; the pre-registered OAuth client of such a server goes, its issuer and scopes stay. The rows of every tenant
-- change, so the updates pass row-level security.
ALTER TABLE "mcp_gateway"."servers_server" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "mcp_gateway"."servers_server" SET
	"credential_mode" = 'secret_reference',
	"credential_reference" = NULL,
	"credential_injection" = NULL,
	"credential_header_name" = NULL,
	"credential_updated_at" = now()
WHERE "credential_mode" = 'stored_secret' OR "credential_reference" NOT LIKE 'secret://%';--> statement-breakpoint
UPDATE "mcp_gateway"."servers_server" SET
	"oauth_client_id" = NULL,
	"oauth_client_auth_method" = NULL,
	"oauth_client_secret_reference" = NULL,
	"oauth_client_secret" = NULL,
	"credential_updated_at" = now()
WHERE "oauth_client_secret" IS NOT NULL OR "oauth_client_secret_reference" NOT LIKE 'secret://%';--> statement-breakpoint
-- A target found for another configuration of its server is never used again, but may hold a copy of such a secret.
ALTER TABLE "mcp_gateway"."connections_target" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DELETE FROM "mcp_gateway"."connections_target" t USING "mcp_gateway"."servers_server" s
WHERE s."tenant_id" = t."tenant_id" AND s."id" = t."server_id"
	AND (t."server_url" <> s."url"
		OR t."configured_at" IS DISTINCT FROM date_trunc('milliseconds', s."credential_updated_at"));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_target" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP COLUMN "credential_secret";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP COLUMN "oauth_client_secret";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_credential_mode" CHECK (credential_mode in ('none', 'secret_reference', 'oauth_per_person'));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_credential_injection" CHECK ((credential_reference is null) = (credential_injection is null) and (credential_injection is null or credential_injection in ('authorization_bearer', 'header')) and (coalesce(credential_injection, '') = 'header') = (credential_header_name is not null));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_oauth_client" CHECK ((oauth_client_id is null) = (oauth_client_auth_method is null) and (oauth_client_auth_method is null or oauth_client_auth_method in ('client_secret_basic', 'client_secret_post', 'none')) and (coalesce(oauth_client_auth_method, 'none') = 'none') = (oauth_client_secret_reference is null));--> statement-breakpoint
CREATE POLICY "secret_binding_sweeper" ON "mcp_gateway"."gateway_tenant" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.secret_binding_sweeper', true) = 'on');
