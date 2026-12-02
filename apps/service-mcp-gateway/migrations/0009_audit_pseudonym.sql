-- The mapping tables of @funduslabs/pseudonymization 0.1 (pseudonymMigrationSql with schema
-- mcp_gateway and prefix audit_pseudonym, ADR 0003 §2, ADR 0020), without its grants: the
-- service grants the application role every table after each migration.
create table "mcp_gateway"."audit_pseudonym_mapping" (
  tenant_id text not null,
  pseudonym text not null check (pseudonym ~ '^psn_[0-9a-hjkmnp-tv-z]{26}$'),
  subject text not null,
  lookup text not null,
  key_version integer not null check (key_version > 0),
  created_at timestamptz not null default now(),
  primary key (tenant_id, pseudonym),
  unique (tenant_id, lookup)
);--> statement-breakpoint
create index on "mcp_gateway"."audit_pseudonym_mapping" (tenant_id, key_version);--> statement-breakpoint
create table "mcp_gateway"."audit_pseudonym_key" (
  tenant_id text primary key,
  current_version integer not null check (current_version > 0),
  previous_version integer check (previous_version > 0 and previous_version < current_version),
  purged_at timestamptz
);--> statement-breakpoint
create table "mcp_gateway"."audit_pseudonym_reidentification" (
  tenant_id text not null,
  approval_id text not null,
  reidentified_at timestamptz not null default now(),
  primary key (tenant_id, approval_id)
);--> statement-breakpoint
alter table "mcp_gateway"."audit_pseudonym_mapping" enable row level security;--> statement-breakpoint
alter table "mcp_gateway"."audit_pseudonym_mapping" force row level security;--> statement-breakpoint
create policy tenant_isolation on "mcp_gateway"."audit_pseudonym_mapping"
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
alter table "mcp_gateway"."audit_pseudonym_key" enable row level security;--> statement-breakpoint
alter table "mcp_gateway"."audit_pseudonym_key" force row level security;--> statement-breakpoint
create policy tenant_isolation on "mcp_gateway"."audit_pseudonym_key"
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));--> statement-breakpoint
alter table "mcp_gateway"."audit_pseudonym_reidentification" enable row level security;--> statement-breakpoint
alter table "mcp_gateway"."audit_pseudonym_reidentification" force row level security;--> statement-breakpoint
create policy tenant_isolation on "mcp_gateway"."audit_pseudonym_reidentification"
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));
