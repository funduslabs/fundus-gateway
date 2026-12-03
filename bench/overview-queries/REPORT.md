# Overview queries on the audit log (FUN-115)

The evidence for [ADR 0031](../../docs/decisions/0031-overview-aggregates.md) §6:
how long the aggregates of the console's overview take on the audit table.

## Setup

- PostgreSQL 18.7 on an Apple M-series laptop, `shared_buffers` 256 MB,
  `work_mem` 4 MB (the default), the gateway's migrations including
  `audit_record_denials`.
- [`seed.sql`](./seed.sql): a tenant with 400,000 calls in the seven days of
  the default range (57,000 a day), 2 % denied and 2 % observed, by 2,048
  callers through 20 virtual servers to 40 servers; and a second tenant
  with 100,000 calls the queries must skip.
- [`measureOverviewQueries.ts`](../../apps/service-mcp-gateway/scripts/measureOverviewQueries.ts)
  runs the repositories `countDenials` and `countUsage` as a role under
  row-level security, five times each:
  `DATABASE_URL=postgres://postgres@localhost:5432/postgres pnpm --filter @funduslabs/service-mcp-gateway bench:overview`
  on an empty database.

## Results (median of five)

| Query                            | Records counted | Each caller on 3 of 40 servers | Each caller on every server |
| -------------------------------- | --------------: | -----------------------------: | --------------------------: |
| `countDenials`, 7 days           |           7,979 |                          39 ms |                       36 ms |
| `countUsage`, 1 day              |          56,994 |                          57 ms |                      206 ms |
| `countUsage`, 7 days             |         398,994 |                         570 ms |                    1,139 ms |
| `countUsage`, 7 days, first form |         398,994 |                                |                    2,978 ms |

"First form" counted distinct callers directly in the grouping sets; it
sorted every record once per set. Counting per server, virtual server and
caller first and rolling that up is the form the service uses.

## Reading

- Denials read only the denied records through the partial index; they
  grow with denials, not with traffic, and stay far below 100 ms at 92
  days of this volume.
- Usage reads every call of its range and grows linearly with it, about
  1.4 µs per record with a realistic spread of callers. At this volume a
  31-day range takes about 2.5 s, so its range is capped at 31 days (92 for
  denials). A tenant with several times this traffic would want
  pre-aggregated hourly counts (ADR 0031, alternatives); the measurement
  is repeatable with a larger `seed.sql`.
