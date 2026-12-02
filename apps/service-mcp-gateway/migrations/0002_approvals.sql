CREATE TABLE "mcp_gateway"."approvals_request" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"status" text NOT NULL,
	"requester_type" text NOT NULL,
	"requester_id" text NOT NULL,
	"reason" text NOT NULL,
	"policy" jsonb NOT NULL,
	"decisions" jsonb NOT NULL,
	"snapshot" jsonb NOT NULL,
	"warnings" jsonb NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by_type" text,
	"closed_by_id" text,
	"withdrawal_reason" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approvals_request_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "approvals_request_subject_type" CHECK (subject_type in ('servers')),
	CONSTRAINT "approvals_request_status" CHECK (status in ('pending', 'approved', 'rejected', 'withdrawn', 'expired')),
	CONSTRAINT "approvals_request_requester_type" CHECK (requester_type in ('user', 'service_account')),
	CONSTRAINT "approvals_request_closed" CHECK ((status = 'pending') = (closed_at is null))
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."approvals_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" DROP CONSTRAINT "servers_server_status";--> statement-breakpoint
CREATE UNIQUE INDEX "approvals_request_open" ON "mcp_gateway"."approvals_request" USING btree ("tenant_id","subject_type","subject_id") WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX "approvals_request_created" ON "mcp_gateway"."approvals_request" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_status" CHECK (status in ('discovery_pending', 'pending_approval', 'approved', 'rejected', 'blocked'));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."approvals_request" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));