-- Written by hand (ADR 0001, amendment of 2026-12-03): `approved`, `blocked` and `observed` are
-- relationships to the tenant's gateway, no longer to the wildcards `user:*` and
-- `service_account:*`, which the platform refuses. Every relationship write that held a wildcard
-- was refused, and so was everything else in its message: the server's and its tools' `tenant`
-- and parent links of a registration, an approval, a server or tool kill switch, and the grants
-- written after them on an object SpiceDB did not know. This migration re-queues what
-- PostgreSQL holds, in the new form and in order, inside the migration's transaction:
-- * a refused message that is still pending is set aside as `dead`, so it no longer holds up
--   the tenant's later changes;
-- * per server: its `tenant` and `gateway` links, `approved` while it is approved, `blocked`
--   while a kill switch stops it, `observed` while it is in observe mode; then per tool its `tenant` and `server` links, `approved` while
--   its pinned definition is approved, `blocked` while a kill switch stops it; then each grant
--   not being revoked, one message each, so a grantee who left the tenant fails only their own.
-- Everything is `touch`ed with the values of the tenant-filtered rows, so a relationship SpiceDB
-- holds already stays as it is, and a parent link is never changed (ADR 0001 §2). A released
-- kill switch whose deletion is still queued is not written again.
ALTER TABLE "mcp_gateway"."outbox_message" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."kill_switches_switch" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."permissions_grant" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "mcp_gateway"."outbox_message" SET
	"status" = 'dead',
	"locked_until" = NULL,
	"last_error" = 'Set aside by migration 0018: the platform refuses wildcard subjects; the relationships are queued again without them.'
WHERE "status" = 'pending' AND "payload"->>'kind' = 'relationshipWrite'
	AND jsonb_path_exists("payload", '$.updates[*].relationship.subject ? (@ like_regex ":\\*$")');--> statement-breakpoint
INSERT INTO "mcp_gateway"."outbox_message" ("tenant_id", "id", "payload")
SELECT server.tenant_id,
	'obx_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
	jsonb_build_object(
		'kind', 'relationshipWrite',
		'resource', 'mcp_gateway/server:' || server.id,
		'updates', jsonb_build_array(
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/server:' || server.id, 'relation', 'tenant', 'subject', 'tenant:' || server.tenant_id)),
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/server:' || server.id, 'relation', 'gateway', 'subject', 'mcp_gateway/gateway:' || server.tenant_id))
		)
		|| CASE WHEN server.status = 'approved' THEN jsonb_build_array(
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/server:' || server.id, 'relation', 'approved', 'subject', 'mcp_gateway/gateway:' || server.tenant_id)))
			ELSE '[]'::jsonb END
		|| CASE WHEN EXISTS (
			SELECT 1 FROM "mcp_gateway"."kill_switches_switch" AS stop
			WHERE stop.tenant_id = server.tenant_id AND stop.scope = 'server' AND stop.server_id = server.id
				AND stop.released_at IS NULL) THEN jsonb_build_array(
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/server:' || server.id, 'relation', 'blocked', 'subject', 'mcp_gateway/gateway:' || server.tenant_id)))
			ELSE '[]'::jsonb END
		|| CASE WHEN server.observed THEN jsonb_build_array(
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/server:' || server.id, 'relation', 'observed', 'subject', 'mcp_gateway/gateway:' || server.tenant_id)))
			ELSE '[]'::jsonb END
	)
FROM "mcp_gateway"."servers_server" AS server
ORDER BY server.tenant_id, server.created_at, server.id;--> statement-breakpoint
INSERT INTO "mcp_gateway"."outbox_message" ("tenant_id", "id", "payload")
SELECT tool.tenant_id,
	'obx_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
	jsonb_build_object(
		'kind', 'relationshipWrite',
		'resource', 'mcp_gateway/server:' || tool.server_id,
		'updates', jsonb_build_array(
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/tool:' || tool.id, 'relation', 'tenant', 'subject', 'tenant:' || tool.tenant_id)),
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/tool:' || tool.id, 'relation', 'server', 'subject', 'mcp_gateway/server:' || tool.server_id))
		)
		|| CASE WHEN tool.status = 'approved' THEN jsonb_build_array(
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/tool:' || tool.id, 'relation', 'approved', 'subject', 'mcp_gateway/gateway:' || tool.tenant_id)))
			ELSE '[]'::jsonb END
		|| CASE WHEN EXISTS (
			SELECT 1 FROM "mcp_gateway"."kill_switches_switch" AS stop
			WHERE stop.tenant_id = tool.tenant_id AND stop.scope = 'tool' AND stop.tool_id = tool.id
				AND stop.released_at IS NULL) THEN jsonb_build_array(
			jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
				'resource', 'mcp_gateway/tool:' || tool.id, 'relation', 'blocked', 'subject', 'mcp_gateway/gateway:' || tool.tenant_id)))
			ELSE '[]'::jsonb END
	)
FROM "mcp_gateway"."servers_tool" AS tool
ORDER BY tool.tenant_id, tool.server_id, tool.id;--> statement-breakpoint
INSERT INTO "mcp_gateway"."outbox_message" ("tenant_id", "id", "payload")
SELECT grant_row.tenant_id,
	'obx_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
	jsonb_build_object(
		'kind', 'relationshipWrite',
		'resource', 'mcp_gateway/server:' || grant_row.server_id,
		'updates', jsonb_build_array(jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
			'resource', CASE WHEN grant_row.tool_id IS NULL THEN 'mcp_gateway/server:' || grant_row.server_id
				ELSE 'mcp_gateway/tool:' || grant_row.tool_id END,
			'relation', CASE WHEN grant_row.tool_id IS NOT NULL THEN 'grantee'
				WHEN grant_row.access = 'tools' THEN 'tool_grantee'
				WHEN grant_row.access = 'prompts' THEN 'prompt_grantee'
				WHEN grant_row.access = 'resources' THEN 'resource_grantee'
				ELSE 'sampling_grantee' END,
			'subject', grant_row.subject_type || ':' || grant_row.subject_id
				|| CASE WHEN grant_row.subject_type <> 'team' THEN ''
					WHEN grant_row.include_subteams THEN '#all_members' ELSE '#member' END)))
	)
FROM "mcp_gateway"."permissions_grant" AS grant_row
WHERE grant_row.revoked_at IS NULL
ORDER BY grant_row.tenant_id, grant_row.created_at, grant_row.id;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."outbox_message" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."kill_switches_switch" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."permissions_grant" FORCE ROW LEVEL SECURITY;
