ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_credential_mode";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_credential_reference";--> statement-breakpoint
-- Added by hand: the credential mode dynamic_secret is gone. Its servers become stored_secret servers
-- without a secret, so every call is refused until an administrator stores one (the migration note in
-- .docs/operator-guide.md). The rows of every tenant are moved, so the update passes row-level security.
ALTER TABLE "mcp_gateway"."servers_server" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "mcp_gateway"."servers_server" SET
	"credential_mode" = 'stored_secret',
	"credential_reference" = NULL,
	"credential_injection" = NULL,
	"credential_header_name" = NULL,
	"credential_updated_at" = now()
WHERE "credential_mode" = 'dynamic_secret';--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_credential_mode" CHECK (credential_mode in ('none', 'secret_reference', 'stored_secret', 'oauth_per_person'));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_credential_reference" CHECK (credential_reference is null or credential_mode = 'secret_reference');
