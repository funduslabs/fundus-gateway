-- The tenant keys of @fundusstack/server-sdk/pseudonymization 0.5 (pseudonymTenantKeyMigrationSql with schema
-- mcp_gateway and prefix audit_pseudonym), without its grants: the service grants the application
-- role every table after each migration. The package generates each tenant's keys and stores them
-- encrypted with the tenant's data key; audit.pseudonymKeys is gone. Mappings of a tenant without a
-- stored key fail with pseudonym_key_missing, as with the move to UUIDv7: create the database anew.
create table "mcp_gateway"."audit_pseudonym_tenant_key" (
  tenant_id text not null,
  version integer not null check (version > 0),
  ciphertext text not null,
  created_at timestamptz not null default now(),
  primary key (tenant_id, version)
);--> statement-breakpoint
alter table "mcp_gateway"."audit_pseudonym_tenant_key" enable row level security;--> statement-breakpoint
alter table "mcp_gateway"."audit_pseudonym_tenant_key" force row level security;--> statement-breakpoint
create policy tenant_isolation on "mcp_gateway"."audit_pseudonym_tenant_key"
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));
