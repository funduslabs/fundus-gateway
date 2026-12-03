# Open-source bundle

> The [operator guide](../docs/operator-guide.md) walks through installing,
> configuring, upgrading and backing up the gateway; this page is the
> reference of the bundle itself.

The MCP Gateway self-hosted with Docker Compose: the platform image
`fundus-platform` and two replicas of the gateway image
`fundus-mcp-gateway`, with PostgreSQL, SpiceDB, Valkey and Mailpit
([ADR 0007](../docs/decisions/0007-gateway-image-and-open-source-bundle.md),
ADR G-0011 §2.3). One tenant (`single` mode) on
`http://fundus.localhost:3000`, and Mailpit, which catches every mail. It is
built on the platform's compose setup (`deploy/compose` of `fundusstack`).

PostgreSQL, SpiceDB and Valkey run as single instances without high
availability; production installations bring their own managed services
and run on Kubernetes with the [Helm chart](./charts/fundus-mcp-gateway/README.md).

| Service              | What it is                                                                                                             | Reached at                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `proxy`              | Caddy: the one entry point, round robin over the platform replicas                                                     | `http://fundus.localhost:3000`             |
| `platform`           | `ghcr.io/funduslabs/fundus-platform`, 2 replicas (`PLATFORM_REPLICAS`)                                                 | through `proxy`                            |
| `mcp-gateway`        | The image `fundus-mcp-gateway` (`apps/service-mcp-gateway`), 2 replicas (`MCP_GATEWAY_REPLICAS`)                       | through the platform: `/api/mcp-gateway/…` |
| `mcp-gateway-valkey` | Valkey of the gateway: `Idempotency-Key` records shared by its replicas                                                | inside only                                |
| `postgres`           | PostgreSQL 18: database `fundus` (schemas `platform` and `mcp_gateway`), databases `spicedb` and `mcp_gateway_journal` | `docker compose exec postgres …`           |
| `spicedb`            | SpiceDB on PostgreSQL (`spicedb-migrate` migrates its datastore first)                                                 | inside only                                |
| `valkey`             | Valkey of the platform: realtime fan-out between its replicas                                                          | inside only                                |
| `mailpit`            | Mailpit: sign-in codes and invitations                                                                                 | `http://localhost:8025`                    |

## Start

Needs Docker Engine 28 or later with Compose 2.20 or later, and `openssl`,
`curl` and `jq`. Older Compose versions can attach a service to only one of
its networks; older engines on Linux let other machines on your local
network reach ports published on `127.0.0.1`, such as Mailpit's, which holds
sign-in codes. Until the images and packages move to public registries
(ADR G-0015), you also need a classic GitHub personal access token with
`read:packages` for the `funduslabs` organisation.

```bash
cd deploy
docker compose version                   # 2.20 or later
./generate-env.sh                        # writes .env with random secrets (or: cp .env.example .env and fill it in)
docker login ghcr.io -u <github-user>    # password: the token; pulls fundus-platform
export NODE_AUTH_TOKEN=<token>           # installs the @funduslabs packages while building the gateway image
docker compose up -d --build             # builds fundus-mcp-gateway:dev from this checkout
./check-health.sh                        # waits until every replica is healthy
```

`docker compose up -d --build` rebuilds the gateway image after a change;
the token reaches the build as a secret and never the image.

To run a published gateway image instead, set `FUNDUS_MCP_GATEWAY_IMAGE` in
`.env`, e.g. `ghcr.io/funduslabs/fundus-mcp-gateway:0.1.0`, pull it and
start without building, so that a failed pull is never replaced by a build
of the checkout under the published name. No `NODE_AUTH_TOKEN` is needed then.

```bash
docker compose pull
docker compose up -d --no-build
```

`http://fundus.localhost:3000` is the installation: browsers and `curl`
resolve every `*.localhost` name to your machine. They may try `::1` first,
while the bundle listens on `127.0.0.1` only; if another program serves port
3000 on `::1`, set `FUNDUS_PORT` to a free port. `FUNDUS_PORT` and
`MAILPIT_PORT` move the two ports.

`docker compose down` stops everything and keeps the data;
`docker compose down -v` deletes it too. `.env` and the volumes belong
together: `postgres/init/` creates the roles with the passwords of `.env`
only when the volume is empty.

## Configuration

[`fundus.config.yaml`](./fundus.config.yaml) is the installation's one
configuration file (ADR G-0011 §3), mounted read-only into every platform
and gateway replica (`/etc/fundus/fundus.config.yaml`). Each reads its own
section: `platform` (with the gateway under `platform.products`) and
`products.mcp-gateway`, which the
[service README](../apps/service-mcp-gateway/README.md#configuration)
describes in full. It holds no secrets: every `${env:NAME}` comes from the
container's environment, which `compose.yaml` fills from `.env`. After a
change, `docker compose up -d --force-recreate platform mcp-gateway`.

| Variable in `.env`                      | Used by                                                                     |
| --------------------------------------- | --------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`                     | the PostgreSQL superuser, only for `postgres/init/`                         |
| `PLATFORM_*`, `SPICEDB_*`               | the platform: its roles, SpiceDB, encryption keys                           |
| `MCP_GATEWAY_PLATFORM_SECRET`           | both: the gateway's client credentials at the platform                      |
| `MCP_GATEWAY_DATABASE_OWNER_PASSWORD`   | the gateway's migration role `mcp_gateway_owner` (owns schema and tables)   |
| `MCP_GATEWAY_DATABASE_APP_PASSWORD`     | the gateway's application role `mcp_gateway_app` (no `BYPASSRLS`)           |
| `MCP_GATEWAY_VALKEY_PASSWORD`           | the gateway's Valkey                                                        |
| `MCP_GATEWAY_JOURNAL_*_PASSWORD`        | the roles of the gateway's erasure journal (database `mcp_gateway_journal`) |
| `MCP_GATEWAY_PSEUDONYM_KEY_V1`          | the tenant's pseudonym key; losing it makes every pseudonym unlinkable      |
| `MCP_GATEWAY_CONNECTION_ENCRYPTION_KEY` | the gateway: encrypts people's tokens of their connections (ADR 0025)       |
| `MCP_GATEWAY_WEBHOOK_SECRET`            | both: signs the platform events delivered to the gateway (ADR 0032)         |

**Audit log and backups.** The gateway records every tool call under a
pseudonym (ADR 0003). The database `mcp_gateway_journal` holds the erasure
journal: back up `fundus` without it, and keep the journal at least as long
as your longest backup of `fundus` (fundusstack ADR 0013 §5.3). Back up
`MCP_GATEWAY_PSEUDONYM_KEY_V1` like the database: without it no pseudonym
can be re-identified. An `.env` and a PostgreSQL volume from before the
journal existed lack both: add the variables and create the database and
roles as `postgres/init/20-mcp-gateway.sh` does, or start over.

**Deleted people and expired licenses.** The platform delivers
`user.deleted`, `user.deactivated` and `license.*` to the gateway
(`platform.products[].webhooks`), signed with `MCP_GATEWAY_WEBHOOK_SECRET`
(ADR 0032). A deleted person's grants, kill switches, connections and
pseudonym are erased; an expired license pauses the definition checks;
`license.data_purge_due` deletes the tenant's data in the gateway. The
pseudonym key is configuration: after a purge, remove the tenant's key
from `audit.pseudonymKeys` yourself. An `.env` from before lacks the
secret: add `MCP_GATEWAY_WEBHOOK_SECRET=whsec_$(openssl rand -base64 32)`.

**Several replicas.** Both services are stateless. The replicas of each
apply their migrations at start under a PostgreSQL advisory lock, so
replicas that start together apply each migration once, and become ready
once migrated (`/health/ready`, the images' health check). The gateway's
`Idempotency-Key` records are in its Valkey, and its outbox is claimed with
leases, so any replica can answer any request. Scale with
`docker compose up -d --scale mcp-gateway=3`; the platform reaches every
replica at `http://mcp-gateway:3000`, which Docker's DNS answers with all of
them.

**Platform address.** The platform serves its JWKS and API only under the
name of its base URL. Inside the bundle the proxy carries the network alias
`fundus.localhost`, so the gateway reaches the platform at
`http://fundus.localhost:3000` (`products.mcp-gateway.platform.url`). To use
another name, change `FUNDUS_BASE_URL` in `compose.yaml` (both services) and
the proxy's alias together.

**Networks** (`fundus-mcp-gateway_…`). The gateway runs with a read-only root
file system, no capabilities and only the networks it needs; upstream MCP
servers are never reached at the bundle's own services
(`upstream.protectedHosts`).

| Network    | Who is in it                                     | Why                                                                    |
| ---------- | ------------------------------------------------ | ---------------------------------------------------------------------- |
| `fundus`   | `proxy`, `platform`, `mcp-gateway`               | the platform forwards to the gateway; the gateway reads its JWKS       |
| `database` | `postgres`, `mcp-gateway`                        | the gateway's schema                                                   |
| `gateway`  | `mcp-gateway`, `mcp-gateway-valkey`              | the gateway's Valkey                                                   |
| `platform` | `platform`, `postgres`, SpiceDB, Valkey, Mailpit | never the gateway: Mailpit holds sign-in codes, Valkey has no password |

The proxy has a fixed address (`10.89.251.10`), which the platform's
`http.trustedProxies` trusts; change both if the subnet `10.89.251.0/24`
clashes with a network of yours (`docker compose up` fails with `Pool
overlaps with other one on this address space`): the network's `subnet`
and `ip_range` and the proxy's `ipv4_address` in `compose.yaml`, and
`platform.http.trustedProxies` in `fundus.config.yaml`.

## First run

From a fresh installation to the first protected tool call. Each step is
what the console does, and [`first-run.sh`](./first-run.sh) does the same
steps through the API, in this order; CI runs it on this bundle and on the
Helm chart (FUN-107). `P` is `http://fundus.localhost:3000/api/platform/v1`,
`G` is `http://fundus.localhost:3000/api/mcp-gateway/v1`; sign-in codes
arrive in Mailpit (`http://localhost:8025`).

1. **The operator creates the tenant.** The operator of
   `fundus.config.yaml` (`operator@example.com`) signs in at
   `http://fundus.localhost:3000` with the mailed code (`POST P/auth/sign-ins`,
   `…/verify-email-code`) and enrols an authenticator app at the first
   sign-in (`…/enroll-mfa`, `…/verify-mfa`). They create the one tenant
   (`single` mode) with its owner's email (`POST P/tenants`); the owner gets
   an invitation.
2. **The owner signs in and acquires the MCP Gateway.** The owner opens the
   invitation link (`POST P/auth/invitations/accept`) and acquires the MCP
   Gateway in the organisation settings, plan `self-hosted`
   (`POST P/organization/licenses`). The built-in `owner` role holds every
   permission, `mcp_gateway.use` and the console permissions
   (`mcp_gateway.manage_servers`, `mcp_gateway.approve_servers`, …)
   included; give other people a role with them. To forward the gateway's
   events, e.g. to a SIEM, subscribe a tenant webhook to `mcp_gateway.*`
   in the organisation settings (`POST P/webhook/subscriptions`); the
   platform signs each delivery with the subscription's secret (Standard
   Webhooks). Its URL must be `https` unless `platform.webhooks.allowHttp` is
   on, and may name a private address only if
   `platform.webhooks.allowedPrivateAddresses` lists it.
3. **The owner sets the gateway up** in the console at
   `http://fundus.localhost:3000/mcp-gateway`: provisions it
   (`POST G/gateway`), registers the MCP server (`POST G/servers`; approved
   on registration, since the owner holds `approve_servers`), bundles one of
   its tools (`GET G/servers/{id}/tools`) in a virtual server
   (`POST G/virtual-servers`) and grants that tool to themself
   (`POST G/permissions`). The client setup of the virtual server
   (`GET G/catalog/virtual-servers/{id}/client-setup`) shows its MCP URL,
   `http://fundus.localhost:3000/api/mcp-gateway/mcp/<slug>`.
4. **An MCP client signs in and calls the tool.** The client gets `401`
   at the MCP URL, finds the platform as the authorization server through
   the Protected Resource Metadata, registers itself (RFC 7591) and sends
   the browser to sign in with PKCE; the owner signs in with the mailed code
   and approves the access, and the client exchanges the code for a token.
   It lists the tools and calls the granted one through the platform proxy.
5. **The call is recorded.** The gateway writes the call's audit record
   (ADR 0003) and sends `mcp_gateway.tool_called`
   (`mcp_gateway.tool_denied` for a refused call) to the tenant's webhook.

**Not yet possible: the grant.** Approving a server writes
`mcp_gateway/server#approved@user:*` (ADR 0009 §5), which
`fundus-platform` 0.2.2 refuses (no wildcard subjects), so the grant
answers `404` and the tool is never listed. Until the platform accepts
them, `first-run.sh` skips the grant and checks that the call is refused,
recorded `denied` and sent as `mcp_gateway.tool_denied`;
`FIRST_RUN_CHECK_CALL=true` runs the whole guide.

```bash
cd deploy
E2E_SUITE=first-run e2e/run.sh     # a fresh bundle with a stub MCP server and a webhook receiver, then first-run.sh
```

`first-run.sh` runs once, on a fresh installation (it creates the tenant
and enrols the operator's authenticator), against any installation: the
header of the script lists its variables (`MCP_SERVER_URL`, `WEBHOOK_URL`,
`FUNDUS_PSQL`, …). It needs `curl`, `jq`, `openssl` and `python3`.

## End-to-end sign-in

[`e2e/`](./e2e) signs an MCP client in against this bundle, with the real
platform image and the gateway image of the checkout
([ADR 0021](../docs/decisions/0021-client-setup-and-sign-in-end-to-end.md)):
the client setup of a virtual server, the `401` challenge, Protected
Resource and authorization server metadata, dynamic registration, sign-in
with the mail code, consent, the token exchange with PKCE, `tools/list`
through the platform proxy, a second connection with the console session
and the revocation of the application. CI runs it after the bundle check.

```bash
cd deploy
e2e/run.sh            # or: e2e/run.sh --no-build, to use an image built before
```

`e2e/run.sh` starts the bundle from empty volumes as the Compose project
`fundus-mcp-gateway-e2e` with `e2e/compose.yaml`, which adds a stub
upstream MCP server and a webhook receiver (at `10.89.252.10`, its
deliveries at `http://127.0.0.1:4100/deliveries`) and allows both plain
HTTP, and runs the Cucumber features, which do the first run (operator, tenant, owner, license)
themselves. It needs `pnpm install` done and the bundle's ports free
(`FUNDUS_PORT` must stay 3000: the gateway reaches the platform at
`fundus.localhost:3000` inside the bundle). Clean up with
`COMPOSE_FILE=compose.yaml:e2e/compose.yaml COMPOSE_PROJECT_NAME=fundus-mcp-gateway-e2e docker compose down -v`.
`features/serverApproval.feature` registers a server from the template
`stub-desk` (`e2e/templates/`), which points at a second stub whose tool
the suite changes through a control port, and checks the re-approval with
its diff. The scenarios tagged `@pending` (`E2E_PROFILE=pending e2e/run.sh`),
the grant of a tool and the decision on a re-approval, wait for the
platform to accept the wildcard subjects of a server's approval; the
features say why.

## Benchmark

[`e2e/benchmark/`](./e2e/benchmark) checks the performance target of 1.0
against this bundle ([ADR 0024](../docs/decisions/0024-call-path-benchmark-in-ci.md),
[ADR 0004](../docs/decisions/0004-call-path-capacity-and-event-delivery.md)):
under 20 ms p95 and 50 ms p99 added latency at 500 calls/s per gateway
instance, with the audit record, the event at the platform and the
tenant's webhook delivery of every call. It reuses the first run of the
end-to-end suite, grants the stub's tool to the owner, subscribes a webhook
receiver to `mcp_gateway.*` and gets an OAuth access token as an MCP client
does, then runs with [oha](https://github.com/hatoo/oha) at a fixed rate
(latency corrected):

| Scenario            | Instances | Rate | What                                                                                          |
| ------------------- | --------- | ---- | --------------------------------------------------------------------------------------------- |
| `direct`            | –         | 500  | `tools/call` straight to the stub: the baseline                                               |
| `direct tools/list` | –         | 500  | `tools/list` straight to the stub: the baseline of `tools/list`                               |
| `tools/list`        | 1         | 500  | through the platform proxy and the gateway                                                    |
| `tools/call`        | 1         | 500  | the same; every call's audit record, its event at the platform and its webhook delivery       |
| `direct x2`         | –         | 1000 | the baseline at twice the rate                                                                |
| `tools/call x2`     | 2         | 1000 | the horizontal check: the gateway scaled to two instances, the platform restarted to use both |

Added latency is a scenario's percentile minus the `direct` percentile of
the same method and rate.
Each scenario records CPU per call by service, SQL statements per call by
database role (`pg_stat_statements` on both clusters), SpiceDB's cache
counters and the queues between a call and its webhook (the gateway's
outbox, the platform's outbox and its webhook deliveries) every second.
A scenario fails when its added p95 or p99 is not below the thresholds, on
an answer other than `200`, when fewer answers than the rate arrive, when
its baseline is not valid, when an instance of the horizontal check
answered too few of the calls, when the queues grew during the window (delivery does not keep up),
or when a call has no succeeded audit record or its event did not reach
the platform once and the receiver within `BENCH_DELIVERY_BOUND` seconds
after the window. ADR 0024 §3 lists every check; `pnpm test` runs their
fixture tests.

```bash
cd deploy
e2e/benchmark.sh --build     # oha, Docker and `pnpm install` needed; BENCH_RATE=100 for a smaller machine
```

`e2e/benchmark.sh` writes the bundle's configuration with plain HTTP to
the stub and the receiver, and with request limits that one load generator
with one token does not hit: per client address
(`platform.rateLimits.requestsPerClient`, 600 a minute by default) and
the proxy's limits of the gateway per tenant and per credential
(`rateLimits.perTenant`, `perCredential` under `platform.products`, 6,000
and 600 a minute). Real traffic comes from many clients; the counters
still run on every request. It starts the bundle from empty volumes as the Compose
project `fundus-mcp-gateway-benchmark` with one gateway instance and
`e2e/benchmark/compose.yaml`, which adds a fast stub MCP server, the
webhook receiver at `10.89.251.20`, SpiceDB on a PostgreSQL cluster of its
own (ADR 0004 §3), `pg_stat_statements`, and ports on 127.0.0.1 (47301,
47302, 47432, 47433, 47443, 47490). The gateway image gets the tag
`fundus-mcp-gateway:benchmark`. Like the end-to-end suite it needs the
bundle's ports and subnet free. Results go to
`e2e/benchmark/results/<time>/` (`results.json`, `summary.md`).

| Variable                  | Default | Meaning                                                     |
| ------------------------- | ------- | ----------------------------------------------------------- |
| `BENCH_RATE`              | `500`   | calls/s against one instance; twice that against two        |
| `BENCH_DURATION`          | `30`    | seconds measured per scenario                               |
| `BENCH_WARMUP`            | `10`    | seconds of the same load before each window, not measured   |
| `BENCH_CONNECTIONS`       | `64`    | connections of the load generator                           |
| `BENCH_DELIVERY_BOUND`    | `60`    | seconds after a window within which every event must arrive |
| `BENCH_MAX_P95_MS`        | `20`    | added p95 threshold                                         |
| `BENCH_MAX_P99_MS`        | `50`    | added p99 threshold                                         |
| `BENCH_PLATFORM_REPLICAS` | `2`     | platform replicas                                           |
| `BENCH_RESULTS_DIR`       |         | where results go                                            |

The platform still refuses the wildcard subjects of a server's approval
(ADR 0021 §6), so until it accepts them the benchmark writes the refused
relationship changes to SpiceDB itself and marks them processed in the
gateway's outbox: test setup only, the measured call path is unchanged.

CI runs it in the workflow `Benchmark` on main, every weekday night (skipped
when a scheduled run already finished every scenario for the commit) and on demand (`gh workflow run benchmark.yml`,
inputs `rate` and `duration`), never on pull requests. The job summary
shows the results and the trend of the last ten runs; `results.json` and
`summary.md` are kept as the artifact `benchmark-results` for 90 days. The
runner is the repository variable `BENCHMARK_RUNNER`
(`blacksmith-2vcpu-ubuntu-2404-arm`, the standard runner, when unset); ADR 0024 says why the standard runner cannot reach the target and
what to size.
