CREATE TABLE "mcp_gateway"."servers_definition_check" (
	"tenant_id" text NOT NULL,
	"server_id" text NOT NULL,
	"due_at" timestamp with time zone DEFAULT now() NOT NULL,
	"checked_at" timestamp with time zone,
	"lease_token" text,
	"leased_until" timestamp with time zone,
	CONSTRAINT "servers_definition_check_tenant_id_server_id_pk" PRIMARY KEY("tenant_id","server_id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_definition_check" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."servers_definition_check" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" DROP CONSTRAINT "approvals_request_subject_type";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" DROP CONSTRAINT "approvals_request_requester_type";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD COLUMN "definition_hash" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD COLUMN "status" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD COLUMN "approved_definition" jsonb;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD COLUMN "approved_definition_hash" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
-- Added by hand (ADR 0013 §6): existing rows of every tenant are filled while row-level security is
-- not forced for the owner, inside the migration's transaction. No legacy definition is trusted:
-- * a tool's hash is PostgreSQL's SHA-256 of the stored jsonb, never equal to a canonical one;
-- * a tool of an approved or blocked server becomes `changed` at once, so it is withheld (the
--   proxy reads PostgreSQL first), and its first check opens its re-approval with the full diff
--   and withdraws `approved` in SpiceDB;
-- * every other tool is `pending_approval`, and a server request opened before this migration
--   pins nothing: its tools carry a hash no tool has and an unknown (`null`) definition, since
--   what the approver saw then is not known; after the server's approval each tool is approved
--   on its own, once the first check lists it canonically;
-- * every server is checked at once.
ALTER TABLE "mcp_gateway"."servers_server" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_definition_check" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "mcp_gateway"."servers_tool" AS tool SET
	"definition_hash" = encode(sha256(convert_to(tool.definition::text, 'UTF8')), 'hex'),
	"status" = CASE WHEN server.status IN ('approved', 'blocked') THEN 'changed' ELSE 'pending_approval' END,
	"approved_definition" = CASE WHEN server.status IN ('approved', 'blocked') THEN tool.definition END,
	"approved_definition_hash" = CASE WHEN server.status IN ('approved', 'blocked') THEN encode(sha256(convert_to(tool.definition::text, 'UTF8')), 'hex') END,
	"approved_at" = CASE WHEN server.status IN ('approved', 'blocked') THEN tool.updated_at END
	FROM "mcp_gateway"."servers_server" AS server
	WHERE server.tenant_id = tool.tenant_id AND server.id = tool.server_id;--> statement-breakpoint
UPDATE "mcp_gateway"."approvals_request" AS request SET "snapshot" = jsonb_set(request.snapshot, '{tools}', (
	SELECT coalesce(jsonb_agg(entry || jsonb_build_object('definition', null, 'definitionHash', repeat('0', 64)) ORDER BY ordinal), '[]'::jsonb)
	FROM jsonb_array_elements(request.snapshot->'tools') WITH ORDINALITY AS listed(entry, ordinal)
))
	WHERE request.subject_type = 'servers';--> statement-breakpoint
INSERT INTO "mcp_gateway"."servers_definition_check" ("tenant_id", "server_id", "checked_at")
	SELECT "tenant_id", "id", "discovered_at" FROM "mcp_gateway"."servers_server";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_definition_check" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ALTER COLUMN "definition_hash" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ALTER COLUMN "status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_definition_check" ADD CONSTRAINT "servers_definition_check_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "mcp_gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "servers_definition_check_due" ON "mcp_gateway"."servers_definition_check" USING btree ("due_at");--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" ADD CONSTRAINT "approvals_request_subject_type" CHECK (subject_type in ('servers', 'tools'));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" ADD CONSTRAINT "approvals_request_requester_type" CHECK (requester_type in ('user', 'service_account', 'system'));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD CONSTRAINT "servers_tool_status" CHECK (status in ('pending_approval', 'approved', 'changed', 'rejected'));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD CONSTRAINT "servers_tool_approved_definition" CHECK ((approved_definition is null) = (approved_definition_hash is null) and (approved_definition is null) = (approved_at is null));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD CONSTRAINT "servers_tool_approved_pinned" CHECK (status <> 'approved' or (approved_definition_hash is not null and approved_definition_hash = definition_hash));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."servers_definition_check" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "definition_checker" ON "mcp_gateway"."servers_definition_check" AS PERMISSIVE FOR ALL TO public USING (current_setting('app.definition_checker', true) = 'on') WITH CHECK (current_setting('app.definition_checker', true) = 'on');