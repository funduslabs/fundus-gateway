CREATE SCHEMA IF NOT EXISTS "gateway";
--> statement-breakpoint
CREATE TABLE "gateway"."approvals_request" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"status" text NOT NULL,
	"requester_type" text NOT NULL,
	"requester_id" text NOT NULL,
	"author_type" text,
	"author_id" text,
	"reason" text NOT NULL,
	"policy" jsonb NOT NULL,
	"decisions" jsonb NOT NULL,
	"snapshot" jsonb NOT NULL,
	"warnings" jsonb NOT NULL,
	"findings" jsonb,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"closed_by_type" text,
	"closed_by_id" text,
	"withdrawal_reason" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approvals_request_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "approvals_request_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "approvals_request_subject_type" CHECK (subject_type in ('servers', 'tools', 'pseudonym')),
	CONSTRAINT "approvals_request_status" CHECK (status in ('pending', 'approved', 'rejected', 'withdrawn', 'expired')),
	CONSTRAINT "approvals_request_requester_type" CHECK (requester_type in ('user', 'service_account', 'system')),
	CONSTRAINT "approvals_request_author" CHECK ((author_type is null) = (author_id is null)),
	CONSTRAINT "approvals_request_closed" CHECK ((status = 'pending') = (closed_at is null))
);
--> statement-breakpoint
ALTER TABLE "gateway"."approvals_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."approvals_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."audit_client" (
	"tenant_id" text NOT NULL,
	"client_id" text NOT NULL,
	"number" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_client_tenant_id_client_id_pk" PRIMARY KEY("tenant_id","client_id"),
	CONSTRAINT "audit_client_number" UNIQUE("tenant_id","number"),
	CONSTRAINT "audit_client_number_positive" CHECK (number > 0)
);
--> statement-breakpoint
ALTER TABLE "gateway"."audit_client" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."audit_client" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."audit_in_flight" (
	"tenant_id" text NOT NULL,
	"record_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "audit_in_flight_tenant_id_record_id_pk" PRIMARY KEY("tenant_id","record_id")
);
--> statement-breakpoint
ALTER TABLE "gateway"."audit_in_flight" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."audit_in_flight" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."audit_record" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"state" text NOT NULL,
	"started_at" timestamp (3) with time zone NOT NULL,
	"finished_at" timestamp (3) with time zone,
	"principal_type" text NOT NULL,
	"principal" text NOT NULL,
	"client_id" text,
	"client_number" integer,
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
	CONSTRAINT "audit_record_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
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
ALTER TABLE "gateway"."audit_record" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."audit_record" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."connections_connection" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"principal_id" text NOT NULL,
	"server_id" text NOT NULL,
	"server_url" text NOT NULL,
	"issuer" text NOT NULL,
	"client_id" text NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text,
	"expires_at" timestamp with time zone,
	"scopes" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	CONSTRAINT "connections_connection_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "connections_connection_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
);
--> statement-breakpoint
ALTER TABLE "gateway"."connections_connection" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."connections_connection" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."connections_target" (
	"tenant_id" text NOT NULL,
	"server_id" text NOT NULL,
	"server_url" text NOT NULL,
	"configured_at" timestamp with time zone,
	"redirect_uri" text NOT NULL,
	"target" jsonb NOT NULL,
	"client" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connections_target_tenant_id_server_id_pk" PRIMARY KEY("tenant_id","server_id")
);
--> statement-breakpoint
ALTER TABLE "gateway"."connections_target" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."connections_target" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."gateway_tenant" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"zed_token" text,
	"second_approver_required" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gateway_tenant_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "gateway_tenant_id_is_tenant" CHECK (id = tenant_id)
);
--> statement-breakpoint
ALTER TABLE "gateway"."gateway_tenant" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."gateway_tenant" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."kill_switches_switch" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"scope" text NOT NULL,
	"server_id" text,
	"tool_id" text,
	"person_type" text,
	"person_id" text,
	"reason" text NOT NULL,
	"triggered_by_type" text NOT NULL,
	"triggered_by_id" text NOT NULL,
	"triggered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"release_reason" text,
	"released_by_type" text,
	"released_by_id" text,
	"released_at" timestamp with time zone,
	"release_applied_at" timestamp with time zone,
	CONSTRAINT "kill_switches_switch_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "kill_switches_switch_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "kill_switches_switch_target_shape" CHECK ((scope = 'server' and server_id is not null and tool_id is null and person_id is null and person_type is null)
        or (scope = 'tool' and server_id is not null and tool_id is not null and person_id is null and person_type is null)
        or (scope = 'person' and server_id is null and tool_id is null and person_id is not null and person_type in ('user', 'service_account'))),
	CONSTRAINT "kill_switches_switch_release" CHECK ((released_at is null and release_reason is null and released_by_type is null and released_by_id is null and release_applied_at is null)
        or (released_at is not null and release_reason is not null and released_by_type is not null and released_by_id is not null))
);
--> statement-breakpoint
ALTER TABLE "gateway"."kill_switches_switch" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."kill_switches_switch" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."outbox_message" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"available_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_until" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"position" bigint GENERATED ALWAYS AS IDENTITY (sequence name "gateway"."outbox_message_position_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	CONSTRAINT "outbox_message_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "outbox_message_status" CHECK (status in ('pending', 'processed', 'dead'))
);
--> statement-breakpoint
ALTER TABLE "gateway"."outbox_message" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."outbox_message" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."permissions_grant" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"server_id" text NOT NULL,
	"tool_id" text,
	"access" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"include_subteams" boolean NOT NULL,
	"granted_by_type" text NOT NULL,
	"granted_by_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "permissions_grant_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "permissions_grant_relationship" UNIQUE NULLS NOT DISTINCT("tenant_id","server_id","tool_id","access","subject_type","subject_id","include_subteams"),
	CONSTRAINT "permissions_grant_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "permissions_grant_access" CHECK (access in ('tools', 'prompts', 'resources', 'sampling')),
	CONSTRAINT "permissions_grant_tool_access" CHECK (tool_id is null or access = 'tools'),
	CONSTRAINT "permissions_grant_subject_type" CHECK (subject_type in ('user', 'service_account', 'team')),
	CONSTRAINT "permissions_grant_subteams" CHECK (subject_type = 'team' or not include_subteams)
);
--> statement-breakpoint
ALTER TABLE "gateway"."permissions_grant" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."permissions_grant" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."secrets_data_key" (
	"tenant_id" text NOT NULL,
	"version" integer NOT NULL,
	"wrapped_key" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "secrets_data_key_tenant_id_version_pk" PRIMARY KEY("tenant_id","version")
);
--> statement-breakpoint
ALTER TABLE "gateway"."secrets_data_key" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."secrets_data_key" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."servers_definition_check" (
	"tenant_id" text NOT NULL,
	"server_id" text NOT NULL,
	"due_at" timestamp with time zone DEFAULT now() NOT NULL,
	"checked_at" timestamp with time zone,
	"lease_token" text,
	"leased_until" timestamp with time zone,
	"paused" boolean DEFAULT false NOT NULL,
	CONSTRAINT "servers_definition_check_tenant_id_server_id_pk" PRIMARY KEY("tenant_id","server_id")
);
--> statement-breakpoint
ALTER TABLE "gateway"."servers_definition_check" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."servers_definition_check" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."servers_server" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"url" text NOT NULL,
	"prefix" text NOT NULL,
	"owner_type" text NOT NULL,
	"owner_id" text NOT NULL,
	"credential_mode" text NOT NULL,
	"credential_reference" text,
	"credential_injection" text,
	"credential_header_name" text,
	"oauth_issuer" text,
	"oauth_client_id" text,
	"oauth_client_secret_reference" text,
	"oauth_client_auth_method" text,
	"oauth_scopes" text[],
	"credential_updated_at" timestamp with time zone,
	"status" text NOT NULL,
	"status_reason" text,
	"observed" boolean DEFAULT false NOT NULL,
	"discovery_next_step" text,
	"discovered_at" timestamp with time zone,
	"registered_by_type" text NOT NULL,
	"registered_by_id" text NOT NULL,
	"url_set_by_type" text,
	"url_set_by_id" text,
	"template_id" text,
	"template_version" integer,
	"zed_token" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "servers_server_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "servers_server_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "servers_server_owner_type" CHECK (owner_type in ('user', 'team')),
	CONSTRAINT "servers_server_credential_mode" CHECK (credential_mode in ('none', 'secret_reference', 'oauth_per_person')),
	CONSTRAINT "servers_server_credential_reference" CHECK (credential_reference is null or credential_mode = 'secret_reference'),
	CONSTRAINT "servers_server_credential_injection" CHECK ((credential_reference is null) = (credential_injection is null) and (credential_injection is null or credential_injection in ('authorization_bearer', 'header')) and (coalesce(credential_injection, '') = 'header') = (credential_header_name is not null)),
	CONSTRAINT "servers_server_oauth" CHECK (credential_mode = 'oauth_per_person' or (oauth_issuer is null and oauth_client_id is null and oauth_scopes is null)),
	CONSTRAINT "servers_server_oauth_client" CHECK ((oauth_client_id is null) = (oauth_client_auth_method is null) and (oauth_client_auth_method is null or oauth_client_auth_method in ('client_secret_basic', 'client_secret_post', 'none')) and (coalesce(oauth_client_auth_method, 'none') = 'none') = (oauth_client_secret_reference is null)),
	CONSTRAINT "servers_server_status" CHECK (status in ('discovery_pending', 'pending_approval', 'approved', 'rejected', 'blocked')),
	CONSTRAINT "servers_server_discovery_next_step" CHECK ((status = 'discovery_pending') = (discovery_next_step is not null)),
	CONSTRAINT "servers_server_url_set_by" CHECK ((url_set_by_type is null) = (url_set_by_id is null)),
	CONSTRAINT "servers_server_template" CHECK ((template_id is null) = (template_version is null))
);
--> statement-breakpoint
ALTER TABLE "gateway"."servers_server" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."servers_tool" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"server_id" text NOT NULL,
	"name" text NOT NULL,
	"exposed_name" text NOT NULL,
	"definition" jsonb NOT NULL,
	"definition_hash" text NOT NULL,
	"status" text NOT NULL,
	"approved_definition" jsonb,
	"approved_definition_hash" text,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "servers_tool_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "servers_tool_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "servers_tool_status" CHECK (status in ('pending_approval', 'approved', 'changed', 'rejected')),
	CONSTRAINT "servers_tool_approved_definition" CHECK ((approved_definition is null) = (approved_definition_hash is null) and (approved_definition is null) = (approved_at is null)),
	CONSTRAINT "servers_tool_approved_pinned" CHECK (status <> 'approved' or (approved_definition_hash is not null and approved_definition_hash = definition_hash))
);
--> statement-breakpoint
ALTER TABLE "gateway"."servers_tool" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."servers_tool" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."settings_change" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"setting" text NOT NULL,
	"previous_value" boolean NOT NULL,
	"new_value" boolean NOT NULL,
	"changed_by_type" text NOT NULL,
	"changed_by_id" text NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "settings_change_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "settings_change_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "settings_change_setting" CHECK (setting in ('isSecondApproverRequired')),
	CONSTRAINT "settings_change_changed_by_type" CHECK (changed_by_type in ('user', 'service_account'))
);
--> statement-breakpoint
ALTER TABLE "gateway"."settings_change" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."settings_change" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."tenant_purge" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"data_retained_until" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"lease_token" text NOT NULL,
	"leased_until" timestamp with time zone NOT NULL,
	CONSTRAINT "tenant_purge_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "tenant_purge_id_is_tenant" CHECK (id = tenant_id)
);
--> statement-breakpoint
ALTER TABLE "gateway"."tenant_purge" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."tenant_purge" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."virtual_servers_server" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "virtual_servers_server_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "virtual_servers_server_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
);
--> statement-breakpoint
ALTER TABLE "gateway"."virtual_servers_server" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."virtual_servers_server" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."virtual_servers_tool" (
	"tenant_id" text NOT NULL,
	"virtual_server_id" text NOT NULL,
	"tool_id" text NOT NULL,
	"server_id" text NOT NULL,
	"name" text NOT NULL,
	"exposed_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "virtual_servers_tool_tenant_id_virtual_server_id_tool_id_pk" PRIMARY KEY("tenant_id","virtual_server_id","tool_id")
);
--> statement-breakpoint
ALTER TABLE "gateway"."virtual_servers_tool" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."virtual_servers_tool" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."connections_authorization" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"state_id" text NOT NULL,
	"principal_id" text NOT NULL,
	"server_id" text NOT NULL,
	"server_url" text NOT NULL,
	"configured_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connections_authorization_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "connections_authorization_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
);
--> statement-breakpoint
ALTER TABLE "gateway"."connections_authorization" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."connections_authorization" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."lifecycle_delivery" (
	"tenant_id" text NOT NULL,
	"webhook_id" text NOT NULL,
	"event_type" text NOT NULL,
	"handled_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lifecycle_delivery_tenant_id_webhook_id_pk" PRIMARY KEY("tenant_id","webhook_id")
);
--> statement-breakpoint
ALTER TABLE "gateway"."lifecycle_delivery" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."lifecycle_delivery" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."lifecycle_tenant_state" (
	"tenant_id" text NOT NULL,
	"id" text NOT NULL,
	"tenant_status" text,
	"tenant_status_at" timestamp with time zone,
	"product_enabled" boolean,
	"product_enabled_at" timestamp with time zone,
	CONSTRAINT "lifecycle_tenant_state_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "lifecycle_tenant_state_id_is_tenant" CHECK (id = tenant_id)
);
--> statement-breakpoint
ALTER TABLE "gateway"."lifecycle_tenant_state" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."lifecycle_tenant_state" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."reidentifications_deadline" (
	"tenant_id" text NOT NULL,
	"reidentification_id" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	CONSTRAINT "reidentifications_deadline_tenant_id_reidentification_id_pk" PRIMARY KEY("tenant_id","reidentification_id")
);
--> statement-breakpoint
ALTER TABLE "gateway"."reidentifications_deadline" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."reidentifications_deadline" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."reidentifications_request" (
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
	CONSTRAINT "reidentifications_request_id_uuid_v7" CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "reidentifications_request_status" CHECK (status in ('requested', 'approved', 'rejected', 'revealed', 'closed')),
	CONSTRAINT "reidentifications_request_close_reason" CHECK ((status = 'closed') = (close_reason is not null) and (close_reason is null or close_reason in ('expired', 'not_revealed', 'subject_erased', 'restored'))),
	CONSTRAINT "reidentifications_request_closed" CHECK ((status in ('requested', 'approved')) = (closed_at is null))
);
--> statement-breakpoint
ALTER TABLE "gateway"."reidentifications_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."reidentifications_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gateway"."tours_tour" (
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
ALTER TABLE "gateway"."tours_tour" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."tours_tour" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gateway"."audit_in_flight" ADD CONSTRAINT "audit_in_flight_tenant_id_record_id_audit_record_tenant_id_id_fk" FOREIGN KEY ("tenant_id","record_id") REFERENCES "gateway"."audit_record"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."connections_connection" ADD CONSTRAINT "connections_connection_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."connections_target" ADD CONSTRAINT "connections_target_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."kill_switches_switch" ADD CONSTRAINT "kill_switches_switch_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."kill_switches_switch" ADD CONSTRAINT "kill_switches_switch_tool" FOREIGN KEY ("tenant_id","tool_id") REFERENCES "gateway"."servers_tool"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."permissions_grant" ADD CONSTRAINT "permissions_grant_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."permissions_grant" ADD CONSTRAINT "permissions_grant_tool" FOREIGN KEY ("tenant_id","tool_id") REFERENCES "gateway"."servers_tool"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."servers_definition_check" ADD CONSTRAINT "servers_definition_check_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."servers_tool" ADD CONSTRAINT "servers_tool_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."virtual_servers_tool" ADD CONSTRAINT "virtual_servers_tool_virtual_server" FOREIGN KEY ("tenant_id","virtual_server_id") REFERENCES "gateway"."virtual_servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."connections_authorization" ADD CONSTRAINT "connections_authorization_server" FOREIGN KEY ("tenant_id","server_id") REFERENCES "gateway"."servers_server"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gateway"."reidentifications_deadline" ADD CONSTRAINT "reidentifications_deadline_request" FOREIGN KEY ("tenant_id","reidentification_id") REFERENCES "gateway"."reidentifications_request"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "approvals_request_open" ON "gateway"."approvals_request" USING btree ("tenant_id","subject_type","subject_id") WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX "approvals_request_created" ON "gateway"."approvals_request" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
CREATE INDEX "audit_in_flight_expires_at" ON "gateway"."audit_in_flight" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "audit_record_started_at" ON "gateway"."audit_record" USING btree ("tenant_id","started_at");--> statement-breakpoint
CREATE INDEX "audit_record_observed" ON "gateway"."audit_record" USING btree ("tenant_id","started_at") WHERE decision = 'observed';--> statement-breakpoint
CREATE INDEX "audit_record_denials" ON "gateway"."audit_record" USING btree ("tenant_id","started_at") WHERE decision = 'denied';--> statement-breakpoint
CREATE UNIQUE INDEX "connections_connection_person_server" ON "gateway"."connections_connection" USING btree ("tenant_id","principal_id","server_id");--> statement-breakpoint
CREATE UNIQUE INDEX "kill_switches_switch_target" ON "gateway"."kill_switches_switch" USING btree ("tenant_id",coalesce("tool_id", "server_id", "person_id")) WHERE release_applied_at is null;--> statement-breakpoint
CREATE INDEX "kill_switches_switch_in_effect" ON "gateway"."kill_switches_switch" USING btree ("tenant_id","server_id") WHERE release_applied_at is null;--> statement-breakpoint
CREATE INDEX "outbox_message_pending" ON "gateway"."outbox_message" USING btree ("available_at") WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX "outbox_message_pending_position" ON "gateway"."outbox_message" USING btree ("tenant_id","position") WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX "outbox_message_processed" ON "gateway"."outbox_message" USING btree ("processed_at") WHERE status = 'processed';--> statement-breakpoint
CREATE INDEX "servers_definition_check_due" ON "gateway"."servers_definition_check" USING btree ("due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "servers_server_prefix" ON "gateway"."servers_server" USING btree ("tenant_id","prefix");--> statement-breakpoint
CREATE UNIQUE INDEX "servers_tool_name" ON "gateway"."servers_tool" USING btree ("tenant_id","server_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "servers_tool_exposed_name" ON "gateway"."servers_tool" USING btree ("tenant_id","exposed_name");--> statement-breakpoint
CREATE INDEX "settings_change_changed" ON "gateway"."settings_change" USING btree ("tenant_id","changed_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "virtual_servers_server_slug" ON "gateway"."virtual_servers_server" USING btree ("tenant_id","slug");--> statement-breakpoint
CREATE INDEX "virtual_servers_server_created" ON "gateway"."virtual_servers_server" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "virtual_servers_tool_exposed_name" ON "gateway"."virtual_servers_tool" USING btree ("tenant_id","virtual_server_id","exposed_name");--> statement-breakpoint
CREATE UNIQUE INDEX "connections_authorization_state" ON "gateway"."connections_authorization" USING btree ("tenant_id","state_id");--> statement-breakpoint
CREATE INDEX "connections_authorization_expiry" ON "gateway"."connections_authorization" USING btree ("tenant_id","expires_at");--> statement-breakpoint
CREATE INDEX "lifecycle_delivery_handled" ON "gateway"."lifecycle_delivery" USING btree ("tenant_id","handled_at");--> statement-breakpoint
CREATE INDEX "reidentifications_deadline_due" ON "gateway"."reidentifications_deadline" USING btree ("due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "reidentifications_request_approval" ON "gateway"."reidentifications_request" USING btree ("tenant_id","approval_id");--> statement-breakpoint
CREATE INDEX "reidentifications_request_created" ON "gateway"."reidentifications_request" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."approvals_request" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."audit_client" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."audit_in_flight" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "audit_sweeper" ON "gateway"."audit_in_flight" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.audit_sweeper', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."audit_record" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."connections_connection" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "connection_key_move" ON "gateway"."connections_connection" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.connection_key_move', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."connections_target" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "connection_key_move" ON "gateway"."connections_target" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.connection_key_move', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."gateway_tenant" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "secret_binding_sweeper" ON "gateway"."gateway_tenant" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.secret_binding_sweeper', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."kill_switches_switch" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."outbox_message" AS PERMISSIVE FOR ALL TO public USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "outbox_dispatcher" ON "gateway"."outbox_message" AS PERMISSIVE FOR ALL TO public USING (current_setting('app.outbox_dispatcher', true) = 'on') WITH CHECK (current_setting('app.outbox_dispatcher', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."permissions_grant" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."secrets_data_key" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "data_key_rewrap" ON "gateway"."secrets_data_key" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.data_key_rewrap', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."servers_definition_check" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "definition_checker" ON "gateway"."servers_definition_check" AS PERMISSIVE FOR ALL TO public USING (current_setting('app.definition_checker', true) = 'on') WITH CHECK (current_setting('app.definition_checker', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."servers_server" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."servers_tool" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."settings_change" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."tenant_purge" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."virtual_servers_server" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."virtual_servers_tool" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."connections_authorization" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."lifecycle_delivery" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "lifecycle_sweeper_select" ON "gateway"."lifecycle_delivery" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.lifecycle_sweeper', true) = 'on');--> statement-breakpoint
CREATE POLICY "lifecycle_sweeper_delete" ON "gateway"."lifecycle_delivery" AS PERMISSIVE FOR DELETE TO public USING (current_setting('app.lifecycle_sweeper', true) = 'on');--> statement-breakpoint
CREATE POLICY "lifecycle_sweeper_age" ON "gateway"."lifecycle_delivery" AS RESTRICTIVE FOR ALL TO public USING (current_setting('app.lifecycle_sweeper', true) is distinct from 'on' or handled_at < now() - interval '30 days') WITH CHECK (true);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."lifecycle_tenant_state" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."reidentifications_deadline" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "reidentification_sweeper" ON "gateway"."reidentifications_deadline" AS PERMISSIVE FOR SELECT TO public USING (current_setting('app.reidentification_sweeper', true) = 'on');--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."reidentifications_request" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "gateway"."tours_tour" AS PERMISSIVE FOR ALL TO public USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
-- The mapping tables and tenant keys of @fundusstack/server-sdk/pseudonymization (pseudonymMigrationSql and
-- pseudonymTenantKeyMigrationSql with schema gateway and prefix audit_pseudonym), without their grants:
-- the service grants the application role every table after each migration.
create table "gateway"."audit_pseudonym_mapping" (
  tenant_id text not null,
  pseudonym text not null check (pseudonym ~ '^psn_[0-9a-hjkmnp-tv-z]{26}$'),
  subject text not null,
  lookup text not null,
  key_version integer not null check (key_version > 0),
  created_at timestamptz not null default now(),
  primary key (tenant_id, pseudonym),
  unique (tenant_id, lookup)
);--> statement-breakpoint
create index on "gateway"."audit_pseudonym_mapping" (tenant_id, key_version);--> statement-breakpoint
create table "gateway"."audit_pseudonym_key" (
  tenant_id text primary key,
  current_version integer not null check (current_version > 0),
  previous_version integer check (previous_version > 0 and previous_version < current_version),
  purged_at timestamptz
);--> statement-breakpoint
create table "gateway"."audit_pseudonym_reidentification" (
  tenant_id text not null,
  approval_id text not null,
  reidentified_at timestamptz not null default now(),
  primary key (tenant_id, approval_id)
);--> statement-breakpoint
alter table "gateway"."audit_pseudonym_mapping" enable row level security;--> statement-breakpoint
alter table "gateway"."audit_pseudonym_mapping" force row level security;--> statement-breakpoint
create policy tenant_isolation on "gateway"."audit_pseudonym_mapping"
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
alter table "gateway"."audit_pseudonym_key" enable row level security;--> statement-breakpoint
alter table "gateway"."audit_pseudonym_key" force row level security;--> statement-breakpoint
create policy tenant_isolation on "gateway"."audit_pseudonym_key"
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
alter table "gateway"."audit_pseudonym_reidentification" enable row level security;--> statement-breakpoint
alter table "gateway"."audit_pseudonym_reidentification" force row level security;--> statement-breakpoint
create policy tenant_isolation on "gateway"."audit_pseudonym_reidentification"
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
create table "gateway"."audit_pseudonym_tenant_key" (
  tenant_id text not null,
  version integer not null check (version > 0),
  ciphertext text not null,
  created_at timestamptz not null default now(),
  primary key (tenant_id, version)
);--> statement-breakpoint
alter table "gateway"."audit_pseudonym_tenant_key" enable row level security;--> statement-breakpoint
alter table "gateway"."audit_pseudonym_tenant_key" force row level security;--> statement-breakpoint
create policy tenant_isolation on "gateway"."audit_pseudonym_tenant_key"
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));
