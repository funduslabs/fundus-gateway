-- Seeds audit records for the overview queries (ADR 0031 §6) into a database
-- migrated to the gateway's schema: a large tenant with 57,000 calls a day
-- for 7 days, the default range (400,000 records), and a second tenant
-- with 100,000, so every query also skips another tenant's rows.
-- 2,048 callers, each calling 3 of 40 servers (10 tools each) through 20
-- virtual servers;
-- 96 % allowed, 2 % denied (spread over four reasons), 2 % observed.
insert into mcp_gateway.audit_record (tenant_id, id, state, started_at, finished_at, principal_type,
  principal, virtual_server_id, server_id, method, item_type, item_id, exposed_name, upstream_name,
  decision, reason, permission, credential_kind, outcome, request_bytes, trace_id)
select tenant, 'aud_' || tenant || lpad(n::text, 12, '0'), 'final',
  now() - (n::double precision / per_day) * interval '1 day',
  now() - (n::double precision / per_day) * interval '1 day' + interval '20 milliseconds',
  'user', 'psn_' || lpad((hashint4(n) & 2047)::text, 26, '0'),
  'vsr_' || lpad(((((hashint4(n) & 2047) * 7 + n % 3) % 40) % 20)::text, 26, '0'),
  'srv_' || lpad((((hashint4(n) & 2047) * 7 + n % 3) % 40)::text, 26, '0'), 'tools/call', 'tool',
  'tol_' || lpad(((((hashint4(n) & 2047) * 7 + n % 3) % 40) * 10 + n % 10)::text, 26, '0'), 'tool__call', 'call',
  case when n % 50 = 0 then 'denied' when n % 50 = 1 then 'observed' else 'allowed' end,
  case when n % 50 = 0 then (array['permission_missing', 'stopped', 'awaiting_approval', 'connection_missing'])[1 + (n / 50) % 4]
    when n % 50 = 1 then 'permission_missing' else 'granted' end,
  'mcp_gateway/tool#call', 'none',
  case when n % 50 = 0 then 'denied' else 'succeeded' end, 256, repeat('0', 32)
from (values ('ten_large', 400000, 57000), ('ten_other', 100000, 14300)) as t(tenant, total, per_day),
  generate_series(1, total) as n;
analyze mcp_gateway.audit_record;
