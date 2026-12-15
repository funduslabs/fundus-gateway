-- Every id of a resource of the gateway is a UUIDv7 (§ 8.7 (1)); each table of such resources
-- checks it. The prefixed ids of earlier versions (`srv_…`) are not converted, as with the
-- platform's move to UUIDv7: this migration fails on a database that holds them, so create the
-- database anew. Ids of the platform's resources (tenants, users, teams) stay as it issues them.
ALTER TABLE "mcp_gateway"."approvals_request" ADD CONSTRAINT "approvals_request_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_record" ADD CONSTRAINT "audit_record_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_authorization" ADD CONSTRAINT "connections_authorization_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."connections_connection" ADD CONSTRAINT "connections_connection_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."kill_switches_switch" ADD CONSTRAINT "kill_switches_switch_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."permissions_grant" ADD CONSTRAINT "permissions_grant_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."reidentifications_request" ADD CONSTRAINT "reidentifications_request_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_tool" ADD CONSTRAINT "servers_tool_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."virtual_servers_server" ADD CONSTRAINT "virtual_servers_server_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');