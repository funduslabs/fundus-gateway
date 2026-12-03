-- Written by hand (ADR 0001, amendment of 2026-12-03): `approved`, `blocked` and `observed` are
-- relationships to the tenant's gateway, no longer to the wildcards `user:*` and
-- `service_account:*`, which the platform refuses. Every relationship write that held a wildcard
-- was refused, and so was everything else in its message: the server's and its tools' `tenant`
-- and parent links of a registration, an approval, a server or tool kill switch, observe mode, and
-- later writes on an object SpiceDB did not know, such as grants. This migration re-derives every
-- relationship the gateway writes from PostgreSQL, in the new form and in order, inside the
-- migration's transaction:
-- * every relationship write still pending is set aside as `dead`: what it would write is queued
--   again below from the rows, so no write held up by a lost link blocks the tenant's queue;
--   pending deletions stay and run first;
-- * first the deletions of grants being revoked and of kill switches being released, so a
--   revocation or release that was lost is applied before any approval comes back;
-- * then per tenant its gateway's `tenant` link; per server its `tenant` and `gateway` links,
--   `approved` while it is approved, `blocked` while a kill switch stops it, `observed` while it is
--   in observe mode; per tool its `tenant` and `server` links, `approved` while its pinned
--   definition is approved, `blocked` while a kill switch stops it; each person a kill switch
--   stops; each grant that is not being revoked, one message each, so a grantee who left the
--   tenant fails only their own.
-- Writes are `touch`ed with the values of the tenant-filtered rows: a relationship SpiceDB holds
-- already stays as it is, and a parent link gets the value it was created with (ADR 0001 §2).
ALTER TABLE "mcp_gateway"."outbox_message" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."gateway_tenant" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."kill_switches_switch" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."permissions_grant" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "mcp_gateway"."outbox_message" SET
	"status" = 'dead',
	"locked_until" = NULL,
	"last_error" = 'Set aside by migration 0018: the relationships are queued again from PostgreSQL, without wildcard subjects.'
WHERE "status" = 'pending' AND "payload"->>'kind' = 'relationshipWrite';--> statement-breakpoint
INSERT INTO "mcp_gateway"."outbox_message" ("tenant_id", "id", "payload")
SELECT grant_row.tenant_id,
	'obx_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
	jsonb_build_object(
		'kind', 'relationshipDelete',
		'resource', 'permissions/grant:' || grant_row.id,
		'filter', jsonb_build_object(
			'resourceType', CASE WHEN grant_row.tool_id IS NULL THEN 'mcp_gateway/server' ELSE 'mcp_gateway/tool' END,
			'resourceId', coalesce(grant_row.tool_id, grant_row.server_id),
			'relation', CASE WHEN grant_row.tool_id IS NOT NULL THEN 'grantee'
				WHEN grant_row.access = 'tools' THEN 'tool_grantee'
				WHEN grant_row.access = 'prompts' THEN 'prompt_grantee'
				WHEN grant_row.access = 'resources' THEN 'resource_grantee'
				ELSE 'sampling_grantee' END,
			'subject', grant_row.subject_type || ':' || grant_row.subject_id
				|| CASE WHEN grant_row.subject_type <> 'team' THEN ''
					WHEN grant_row.include_subteams THEN '#all_members' ELSE '#member' END)
	)
FROM "mcp_gateway"."permissions_grant" AS grant_row
WHERE grant_row.revoked_at IS NOT NULL
ORDER BY grant_row.tenant_id, grant_row.revoked_at, grant_row.id;--> statement-breakpoint
INSERT INTO "mcp_gateway"."outbox_message" ("tenant_id", "id", "payload")
SELECT stop.tenant_id,
	'obx_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
	jsonb_build_object(
		'kind', 'relationshipDelete',
		'resource', 'kill_switches/kill_switch:' || stop.id,
		'filter', CASE
			WHEN stop.scope = 'tool' THEN jsonb_build_object(
				'resourceType', 'mcp_gateway/tool', 'resourceId', stop.tool_id, 'relation', 'blocked')
			WHEN stop.scope = 'server' THEN jsonb_build_object(
				'resourceType', 'mcp_gateway/server', 'resourceId', stop.server_id, 'relation', 'blocked')
			ELSE jsonb_build_object(
				'resourceType', 'mcp_gateway/gateway', 'resourceId', stop.tenant_id, 'relation', 'blocked',
				'subject', stop.person_type || ':' || stop.person_id) END
	)
FROM "mcp_gateway"."kill_switches_switch" AS stop
WHERE stop.released_at IS NOT NULL AND stop.release_applied_at IS NULL
ORDER BY stop.tenant_id, stop.released_at, stop.id;--> statement-breakpoint
INSERT INTO "mcp_gateway"."outbox_message" ("tenant_id", "id", "payload")
SELECT gateway.tenant_id,
	'obx_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
	jsonb_build_object(
		'kind', 'relationshipWrite',
		'resource', 'mcp_gateway/gateway:' || gateway.tenant_id,
		'updates', jsonb_build_array(jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
			'resource', 'mcp_gateway/gateway:' || gateway.tenant_id, 'relation', 'tenant', 'subject', 'tenant:' || gateway.tenant_id)))
	)
FROM "mcp_gateway"."gateway_tenant" AS gateway
ORDER BY gateway.tenant_id;--> statement-breakpoint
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
SELECT stop.tenant_id,
	'obx_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 26),
	jsonb_build_object(
		'kind', 'relationshipWrite',
		'resource', 'mcp_gateway/gateway:' || stop.tenant_id,
		'updates', jsonb_build_array(jsonb_build_object('operation', 'touch', 'relationship', jsonb_build_object(
			'resource', 'mcp_gateway/gateway:' || stop.tenant_id, 'relation', 'blocked',
			'subject', stop.person_type || ':' || stop.person_id)))
	)
FROM "mcp_gateway"."kill_switches_switch" AS stop
WHERE stop.scope = 'person' AND stop.released_at IS NULL
ORDER BY stop.tenant_id, stop.triggered_at, stop.id;--> statement-breakpoint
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
ALTER TABLE "mcp_gateway"."gateway_tenant" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."kill_switches_switch" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."permissions_grant" FORCE ROW LEVEL SECURITY;
