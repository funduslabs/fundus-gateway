# Open-source bundle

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

| Variable in `.env`                    | Used by                                                                     |
| ------------------------------------- | --------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`                   | the PostgreSQL superuser, only for `postgres/init/`                         |
| `PLATFORM_*`, `SPICEDB_*`             | the platform: its roles, SpiceDB, encryption keys                           |
| `MCP_GATEWAY_PLATFORM_SECRET`         | both: the gateway's client credentials at the platform                      |
| `MCP_GATEWAY_DATABASE_OWNER_PASSWORD` | the gateway's migration role `mcp_gateway_owner` (owns schema and tables)   |
| `MCP_GATEWAY_DATABASE_APP_PASSWORD`   | the gateway's application role `mcp_gateway_app` (no `BYPASSRLS`)           |
| `MCP_GATEWAY_VALKEY_PASSWORD`         | the gateway's Valkey                                                        |
| `MCP_GATEWAY_JOURNAL_*_PASSWORD`      | the roles of the gateway's erasure journal (database `mcp_gateway_journal`) |
| `MCP_GATEWAY_PSEUDONYM_KEY_V1`        | the tenant's pseudonym key; losing it makes every pseudonym unlinkable      |

**Audit log and backups.** The gateway records every tool call under a
pseudonym (ADR 0003). The database `mcp_gateway_journal` holds the erasure
journal: back up `fundus` without it, and keep the journal at least as long
as your longest backup of `fundus` (fundusstack ADR 0013 §5.3). Back up
`MCP_GATEWAY_PSEUDONYM_KEY_V1` like the database: without it no pseudonym
can be re-identified. An `.env` and a PostgreSQL volume from before the
journal existed lack both: add the variables and create the database and
roles as `postgres/init/20-mcp-gateway.sh` does, or start over.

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
clashes with a network of yours.

## First run

An operator creates the tenant and invites its owner, and the owner acquires
the MCP Gateway under `platform.products` (plan `self-hosted`): the steps
are in the platform's compose README (`deploy/compose/README.md` of
`fundusstack`, "First run"), with `http://fundus.localhost:3000` as the
address. The console is then at `http://fundus.localhost:3000/mcp-gateway`,
and the API at `http://fundus.localhost:3000/api/mcp-gateway/v1/…`. A
scripted run from installation to the first protected tool call follows.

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
upstream MCP server and allows it plain HTTP, and runs the Cucumber
features, which do the first run (operator, tenant, owner, license)
themselves. It needs `pnpm install` done and the bundle's ports free
(`FUNDUS_PORT` must stay 3000: the gateway reaches the platform at
`fundus.localhost:3000` inside the bundle). Clean up with
`COMPOSE_FILE=compose.yaml:e2e/compose.yaml COMPOSE_PROJECT_NAME=fundus-mcp-gateway-e2e docker compose down -v`.
The scenario tagged `@pending` (`E2E_PROFILE=pending e2e/run.sh`) waits for the platform to accept the wildcard subjects of a server's approval;
the feature says why.
