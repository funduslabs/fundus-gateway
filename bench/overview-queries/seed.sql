-- Seeds audit records for the overview queries (ADR 0031 §6) into a database
-- migrated to the gateway's schema: a large tenant with 200,000 calls a day
-- for 30 days (6 million records) and a second tenant with a million, so
-- every query also has to skip another tenant's rows.
-- 2,000 callers, 40 servers with 10 tools each, 20 virtual servers;
-- 94 % allowed, 4 % denied (spread over four reasons), 2 % observed.
\set ON_ERROR_STOP on
insert into mcp_gateway.audit_record (tenant_id, id, state, started_at, finished_at, principal_type,
  principal, virtual_server_id, server_id, method, item_type, item_id, exposed_name, upstream_name,
  decision, reason, permission, credential_kind, outcome, request_bytes, trace_id)
select tenant, 'aud_' || tenant || lpad(n::text, 12, '0'), 'final',
  now() - (n::double precision / per_day) * interval '1 day',
  now() - (n::double precision / per_day) * interval '1 day' + interval '20 milliseconds',
  'user', 'psn_' || lpad((hashint4(n) & 2047)::text, 26, '0'),
  'vsr_' || lpad((hashint4(n + 1) & 15 + n % 5)::text, 26, '0'),
  'srv_' || lpad((n % 40)::text, 26, '0'), 'tools/call', 'tool',
  'tol_' || lpad((n % 400)::text, 26, '0'), 'srv' || n % 40 || '__tool' || n % 400, 'tool' || n % 400,
  case when n % 50 < 2 then 'denied' when n % 50 = 2 then 'observed' else 'allowed' end,
  case when n % 50 < 2 then (array['permission_missing', 'stopped', 'awaiting_approval', 'connection_missing'])[1 + (n / 50) % 4]
    when n % 50 = 2 then 'permission_missing' else 'granted' end,
  'mcp_gateway/tool#call', 'none',
  case when n % 50 < 2 then 'denied' else 'succeeded' end, 256, repeat('0', 32)
from (values ('ten_large', 6000000, 200000), ('ten_other', 1000000, 33333)) as t(tenant, total, per_day),
  generate_series(1, total) as n;
analyze mcp_gateway.audit_record;
