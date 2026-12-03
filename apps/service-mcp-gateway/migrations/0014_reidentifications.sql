CREATE TABLE "mcp_gateway"."reidentifications_deadline" (
	"tenant_id" text NOT NULL,
	"reidentification_id" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	CONSTRAINT "reidentifications_deadline_tenant_id_reidentification_id_pk" PRIMARY KEY("tenant_id","reidentification_id")
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."reidentifications_deadline" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."reidentifications_deadline" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mcp_gateway"."reidentifications_request" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"approval_id" text NOT NULL,
	"pseudonym" text NOT NULL,
	"audit_record_ids" jsonb NOT NULL,
	"requester_id" text NOT NULL,
	"status" text NOT NULL,
	"close_reason" text,
	"created_at" timestamp with time zone NOT NULL,
	"approved_at" timestamp with time zone,
	"revealed_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reidentifications_request_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "reidentifications_request_status" CHECK (status in ('requested', 'approved', 'rejected', 'revealed', 'closed')),
	CONSTRAINT "reidentifications_request_close_reason" CHECK ((status = 'closed') = (close_reason is not null) and (close_reason is null or close_reason in ('expired', 'not_revealed', 'subject_erased', 'restored'))),
	CONSTRAINT "reidentifications_request_closed" CHECK ((status in ('requested', 'approved')) = (closed_at is null))
);
--> statement-breakpoint
ALTER TABLE "mcp_gateway"."reidentifications_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: every tenant table forces row-level security, also for its owner (ADR G-0011 §7.4.3).
ALTER TABLE "mcp_gateway"."reidentifications_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" DROP CONSTRAINT "approvals_request_subject_type";--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."reidentifications_deadline" ADD CONSTRAINT "reidentifications_deadline_request" FOREIGN KEY ("tenant_id","reidentification_id") REFERENCES "mcp_gateway"."reidentifications_request"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reidentifications_deadline_due" ON "mcp_gateway"."reidentifications_deadline" USING btree ("due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "reidentifications_request_approval" ON "mcp_gateway"."reidentifications_request" USING btree ("tenant_id","approval_id");--> statement-breakpoint
CREATE INDEX "reidentifications_request_created" ON "mcp_gateway"."reidentifications_request" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" ADD CONSTRAINT "approvals_request_subject_type" CHECK (subject_type in ('servers', 'tools', 'pseudonym'));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."reidentifications_deadline" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "reidentification_sweeper" ON "mcp_gateway"."reidentifications_deadline" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.reidentification_sweeper', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "mcp_gateway"."reidentifications_request" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));