-- FUN-387: how far each person got in the guided tour of the console, deleted with the person and with the tenant.
CREATE TABLE "mcp_gateway"."tours_tour" (
	"tenant_id" text NOT NULL,
	"user_id" text NOT NULL,
	"status" text NOT NULL,
	"focus" text NOT NULL,
	"step" text NOT NULL,
	"call" text NOT NULL,
	CONSTRAINT "tours_tour_tenant_id_user_id_pk" PRIMARY KEY("tenant_id","user_id"),
	CONSTRAINT "tours_tour_status" CHECK (status in ('running', 'left', 'finished')),
	CONSTRAINT "tours_tour_call" CHECK (call in ('none', 'client', 'browser'))
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."tours_tour" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."tours_tour" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."tours_tour" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));