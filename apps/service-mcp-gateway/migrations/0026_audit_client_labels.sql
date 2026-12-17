-- FUN-187: every MCP client of a tenant gets a number, in the order it first appeared, which the audit API shows as
-- "Client <number>" instead of its client_id. The records written so far get their numbers here: audit_record forces
-- row-level security on its owner too, so the backfill lifts that for its two statements and forces it again.
CREATE TABLE "mcp_gateway"."audit_client" (
	"tenant_id" text NOT NULL,
	"client_id" text NOT NULL,
	"number" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_client_tenant_id_client_id_pk" PRIMARY KEY("tenant_id","client_id"),
	CONSTRAINT "audit_client_number" UNIQUE("tenant_id","number"),
	CONSTRAINT "audit_client_number_positive" CHECK (number > 0)
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_client" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_client" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_record" ADD COLUMN "client_number" integer;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."audit_client" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_client" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_record" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
INSERT INTO "mcp_gateway"."audit_client" ("tenant_id", "client_id", "number", "created_at")
SELECT "tenant_id", "client_id",
  row_number() OVER (PARTITION BY "tenant_id" ORDER BY min("started_at"), "client_id"), min("started_at")
FROM "mcp_gateway"."audit_record"
WHERE "client_id" IS NOT NULL
GROUP BY "tenant_id", "client_id";--> statement-breakpoint
UPDATE "mcp_gateway"."audit_record" AS r SET "client_number" = c."number"
FROM "mcp_gateway"."audit_client" AS c
WHERE c."tenant_id" = r."tenant_id" AND c."client_id" = r."client_id";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_record" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_client" FORCE ROW LEVEL SECURITY;
