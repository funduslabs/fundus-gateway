-- Edited: IF NOT EXISTS, because the migrator creates the schema for its own table first.
CREATE SCHEMA IF NOT EXISTS "mcp_gateway";
--> statement-breakpoint
CREATE TABLE "mcp_gateway"."outbox_message" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"available_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_until" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"position" bigint GENERATED ALWAYS AS IDENTITY (sequence name "mcp_gateway"."outbox_message_position_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	CONSTRAINT "outbox_message_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "outbox_message_status" CHECK (status in ('pending', 'processed', 'dead'))
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."outbox_message" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."outbox_message" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."gateway_tenant" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"zed_token" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gateway_tenant_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "gateway_tenant_id_is_tenant" CHECK (id = tenant_id)
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."gateway_tenant" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."gateway_tenant" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "outbox_message_pending" ON "mcp_gateway"."outbox_message" USING btree ("available_at") WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX "outbox_message_pending_position" ON "mcp_gateway"."outbox_message" USING btree ("tenant_id","position") WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX "outbox_message_processed" ON "mcp_gateway"."outbox_message" USING btree ("processed_at") WHERE status = 'processed';--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."outbox_message" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "outbox_dispatcher" ON "mcp_gateway"."outbox_message" AS PERMISSIVE FOR ALL TO public USING (current_setting('app.outbox_dispatcher', true) = 'on') WITH CHECK (current_setting('app.outbox_dispatcher', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."gateway_tenant" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));