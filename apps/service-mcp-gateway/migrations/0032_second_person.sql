-- FUN-518: a tenant can require that nobody approves their own server. gateway_tenant holds the rule, settings_change
-- who changed it, a server who last set its URL and an approval request whose server or change it is.
CREATE TABLE "mcp_gateway"."settings_change" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"setting" text NOT NULL,
	"previous_value" boolean NOT NULL,
	"new_value" boolean NOT NULL,
	"changed_by_type" text NOT NULL,
	"changed_by_id" text NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "settings_change_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "settings_change_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "settings_change_setting" CHECK (setting in ('isSecondApproverRequired')),
	CONSTRAINT "settings_change_changed_by_type" CHECK (changed_by_type in ('user', 'service_account'))
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."settings_change" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."settings_change" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" ADD COLUMN "author_type" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" ADD COLUMN "author_id" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."gateway_tenant" ADD COLUMN "second_approver_required" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "url_set_by_type" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "url_set_by_id" text;--> statement-breakpoint
CREATE INDEX "settings_change_changed" ON "mcp_gateway"."settings_change" USING btree ("tenant_id","changed_at","id");--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" ADD CONSTRAINT "approvals_request_author" CHECK ((author_type is null) = (author_id is null));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_url_set_by" CHECK ((url_set_by_type is null) = (url_set_by_id is null));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."settings_change" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
-- Who changed the URL of an existing server is known from the request its new URL opened. Row-level security is forced
-- on the owner too, so the update lifts that for its statement and forces it again.
ALTER TABLE "mcp_gateway"."servers_server" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "mcp_gateway"."servers_server" AS s SET "url_set_by_type" = r."requester_type", "url_set_by_id" = r."requester_id"
FROM (
  SELECT DISTINCT ON ("tenant_id", "subject_id") "tenant_id", "subject_id", "requester_type", "requester_id"
  FROM "mcp_gateway"."approvals_request"
  WHERE "subject_type" = 'servers' AND "reason" = 'The server''s URL changed.'
  ORDER BY "tenant_id", "subject_id", "created_at" DESC, "id" DESC
) AS r
WHERE r."tenant_id" = s."tenant_id" AND r."subject_id" = s."id";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" FORCE ROW LEVEL SECURITY;
