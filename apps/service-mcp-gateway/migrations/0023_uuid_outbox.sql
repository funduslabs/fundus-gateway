-- @fundusstack/server-sdk/events 0.3 and later expect the outbox's tenant_id and id as uuid. Prefixed
-- ids of earlier versions (`obx_…`, `ten_…`) are not converted, as in 0019: this migration fails on
-- a database that holds them, so create the database anew. Added by hand: the policy that reads
-- tenant_id is dropped before its column changes type and created again afterwards.
DROP POLICY "tenant_isolation" ON "mcp_gateway"."outbox_message";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."outbox_message" ALTER COLUMN "tenant_id" SET DATA TYPE uuid USING "tenant_id"::uuid;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."outbox_message" ALTER COLUMN "id" SET DATA TYPE uuid USING "id"::uuid;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."outbox_message" AS PERMISSIVE FOR ALL TO public USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
