CREATE TABLE "mcp_gateway"."audit_in_flight" (
	"tenant_id" text NOT NULL,
	"record_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "audit_in_flight_tenant_id_record_id_pk" PRIMARY KEY("tenant_id","record_id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_in_flight" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_in_flight" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."audit_record" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"state" text NOT NULL,
	"started_at" timestamp (3) with time zone NOT NULL,
	"finished_at" timestamp (3) with time zone,
	"principal_type" text NOT NULL,
	"principal" text NOT NULL,
	"client_id" text,
	"client_name" text,
	"virtual_server_id" text NOT NULL,
	"server_id" text,
	"method" text NOT NULL,
	"item_type" text NOT NULL,
	"item_id" text,
	"exposed_name" text,
	"upstream_name" text,
	"definition_hash" text,
	"decision" text NOT NULL,
	"reason" text NOT NULL,
	"permission" text,
	"credential_kind" text,
	"outcome" text,
	"error_code" bigint,
	"upstream_error" boolean DEFAULT false NOT NULL,
	"rounds" integer DEFAULT 1 NOT NULL,
	"input_requests" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"duration_ms" integer,
	"upstream_duration_ms" integer,
	"request_bytes" integer NOT NULL,
	"response_bytes" integer,
	"trace_id" text NOT NULL,
	CONSTRAINT "audit_record_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "audit_record_state" CHECK (state in ('in_flight', 'final')),
	CONSTRAINT "audit_record_principal_type" CHECK (principal_type in ('user', 'service_account')),
	CONSTRAINT "audit_record_method" CHECK (method in ('tools/call', 'prompts/get', 'resources/read', 'completion/complete')),
	CONSTRAINT "audit_record_item_type" CHECK (item_type in ('tool', 'prompt', 'resource')),
	CONSTRAINT "audit_record_decision" CHECK (decision in ('allowed', 'denied', 'observed')),
	CONSTRAINT "audit_record_reason" CHECK (reason in ('granted', 'permission_missing', 'awaiting_approval', 'stopped', 'server_unchecked', 'connection_missing', 'invalid_request', 'input_refused')),
	CONSTRAINT "audit_record_credential_kind" CHECK (credential_kind in ('personal', 'shared', 'none')),
	CONSTRAINT "audit_record_outcome" CHECK (outcome in ('succeeded', 'failed', 'denied', 'timed_out', 'cancelled', 'abandoned', 'unknown')),
	CONSTRAINT "audit_record_final" CHECK ((state = 'final') = (outcome is not null and finished_at is not null)),
	CONSTRAINT "audit_record_denied" CHECK ((decision = 'denied') = (outcome = 'denied'))
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_record" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_record" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."audit_in_flight" ADD CONSTRAINT "audit_in_flight_tenant_id_record_id_audit_record_tenant_id_id_fk" FOREIGN KEY ("tenant_id","record_id") REFERENCES "mcp_gateway"."audit_record"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_in_flight_expires_at" ON "mcp_gateway"."audit_in_flight" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "audit_record_started_at" ON "mcp_gateway"."audit_record" USING btree ("tenant_id","started_at");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."audit_in_flight" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "audit_sweeper" ON "mcp_gateway"."audit_in_flight" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.audit_sweeper', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."audit_record" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));