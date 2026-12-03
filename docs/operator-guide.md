# Operator guide

How to install, configure, run, upgrade and back up the open-source edition
of the Fundus MCP Gateway. It is written for the platform team that runs
it. Related guides:

- [SIEM forwarding](./siem-forwarding.md): the gateway's events in a SIEM.
- [Data and pseudonymisation](./data-protection.md): what the gateway
  stores, for works councils and data protection officers.
- [User guide](./user-guide.md): for the people who connect their MCP
  clients.

## Contents

1. [What you install](#1-what-you-install)
2. [Before you start](#2-before-you-start)
3. [Install with Docker Compose](#3-install-with-docker-compose)
4. [Install on Kubernetes with Helm](#4-install-on-kubernetes-with-helm)
5. [First run](#5-first-run)
6. [Configuration reference](#6-configuration-reference)
7. [Several replicas](#7-several-replicas)
8. [Upgrades and migrations](#8-upgrades-and-migrations)
9. [Backups and restore](#9-backups-and-restore)
10. [Health, logs and metrics](#10-health-logs-and-metrics)
11. [Troubleshooting](#11-troubleshooting)
12. [Known limitations](#12-known-limitations)

## 1. What you install

The gateway is a product of the Fundus platform. An installation always
runs both:

| Part                   | Image                                   | What it does                                                                                                                                      |
| ---------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform               | `ghcr.io/funduslabs/fundus-platform`    | Sign-in, users, teams, roles, tokens, OAuth for MCP clients, authorisation (SpiceDB), webhooks, the console shell; the one entry point            |
| Gateway                | `ghcr.io/funduslabs/fundus-mcp-gateway` | The gateway's API, the MCP proxy (`/api/mcp-gateway/mcp/<virtual server>`) and its console module; reached only through the platform              |
| PostgreSQL 18          |                                         | Database `fundus` (schemas `platform` and `mcp_gateway`), database `spicedb`, and the gateway's erasure journal in database `mcp_gateway_journal` |
| SpiceDB                | `authzed/spicedb`                       | Relationships and permission checks; the platform writes its schema, the gateway's fragment included                                              |
| Valkey (two instances) | `valkey/valkey`                         | The platform's realtime fan-out; the gateway's `Idempotency-Key` records (with a password)                                                        |
| Mail (SMTP)            |                                         | Sign-in codes and invitations; the compose bundle catches them in Mailpit                                                                         |

Every request, MCP clients included, goes to the platform. The platform
authenticates it and forwards `/api/mcp-gateway/…` to a gateway replica
with a short-lived JWT; the gateway accepts nothing else. Upstream MCP
servers are reached by the gateway only, over Streamable HTTP.

```
MCP client ──► platform (proxy, OAuth) ──► gateway replica ──► upstream MCP server
browser   ──►        │                          │
                     ├─ SpiceDB ◄───────────────┤ (checks, relationship changes)
                     └─ PostgreSQL ◄────────────┘ (own schema, own roles)
```

Architecture and decisions: [README](../README.md#architecture),
[decisions](./decisions/README.md).

## 2. Before you start

**Registry access.** Until the move to public registries
([ADR G-0015](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0015-interim-github-packages-registry.md)),
the platform image, the Helm charts and the `@funduslabs/*` npm packages
are private on GitHub. You need a classic GitHub personal access token with
`read:packages` for the `funduslabs` organisation:

- `docker login ghcr.io -u <github-user>` (the token as password) pulls
  `fundus-platform`;
- `NODE_AUTH_TOKEN=<token>` lets the image build install the
  `@funduslabs/*` packages;
- `helm registry login ghcr.io` and an image pull secret for Kubernetes.

**The gateway image is built from a checkout until its first release.**
`ghcr.io/funduslabs/fundus-mcp-gateway` is published by the release
workflow once the first version is released; until then the compose bundle
builds it from your checkout (`docker compose up --build`), and the Helm
chart needs that image pushed to a registry your cluster can pull from.
Once it is published, set `FUNDUS_MCP_GATEWAY_IMAGE` (compose) or
`image.tag` (Helm) and no token is needed for the gateway.

**Tools.**

| For         | Needs                                                                                                                                                                                                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compose     | Docker Engine 28 or later with **Compose 2.20 or later** (`docker compose version`), `openssl`, `curl`, `jq`; `python3` for `first-run.sh`. With an older Compose the second replica of a service joins only one of its networks, and the platform cannot reach the gateway ([Troubleshooting](#11-troubleshooting)). |
| Helm        | Kubernetes 1.29 or later, Helm 3.8 or later (or Helm 4)                                                                                                                                                                                                                                                               |
| Development | Node.js 22.18 or later and pnpm 10 ([README](../README.md#development))                                                                                                                                                                                                                                               |

**Upstream MCP servers** must speak MCP over Streamable HTTP at an `https`
URL. `http` URLs are refused unless `upstream.allowHttp` is on (for tests).
stdio servers are not hosted by the gateway; run them behind an HTTP
bridge of your own if you need one.

## 3. Install with Docker Compose

The compose bundle in [`deploy/`](../deploy/README.md) runs everything on
one machine: two platform replicas behind a Caddy proxy, two gateway
replicas, PostgreSQL, SpiceDB, two Valkeys and Mailpit, one tenant
(`single` mode) on `http://fundus.localhost:3000`. It is meant for
evaluation and small installations; PostgreSQL, SpiceDB and Valkey run as
single instances without high availability.

```bash
git clone https://github.com/funduslabs/fundus-mcp-gateway.git
cd fundus-mcp-gateway/deploy
docker compose version                   # must be 2.20 or later
./generate-env.sh                        # writes .env with random secrets
docker login ghcr.io -u <github-user>    # password: the token
export NODE_AUTH_TOKEN=<token>           # for the image build only; never stored in the image
docker compose up -d --build             # builds fundus-mcp-gateway:dev, starts everything
./check-health.sh                        # waits until every replica is healthy and the gateway is registered
```

The first build takes a few minutes. `check-health.sh` ends with one line
per gateway replica (`Replica 1 serves {"name":"service-mcp-gateway",…}`);
anything else names the step that failed.

**Before you go further, change these in [`fundus.config.yaml`](../deploy/fundus.config.yaml):**

- `platform.operators`: the email addresses that may create the tenant
  (default `operator@example.com`).
- `platform.mail`: your SMTP server and sender, if mail should leave the
  machine. With Mailpit, sign-in codes are read at `http://localhost:8025`.
- `platform.baseUrl` and `FUNDUS_BASE_URL` in `compose.yaml`: the public
  address, if it is not `http://fundus.localhost:3000`. Read
  [Platform address](../deploy/README.md#configuration) first: the gateway
  must reach the platform under that name.

Then `docker compose up -d --force-recreate platform mcp-gateway`.

**Keep `.env` safe.** It holds every password and key of the
installation, among them `MCP_GATEWAY_PSEUDONYM_KEY_V1` (without it no
pseudonym can be re-identified) and `MCP_GATEWAY_CONNECTION_ENCRYPTION_KEY`
(without it people's connections cannot be decrypted). `.env` and the
PostgreSQL volume belong together: the database roles get their passwords
from `.env` only when the volume is created.

| Command                                      | Effect                                                           |
| -------------------------------------------- | ---------------------------------------------------------------- |
| `docker compose down`                        | stops everything, keeps the data                                 |
| `docker compose down -v` and deleting `.env` | deletes everything; `./generate-env.sh` starts over              |
| `docker compose up -d --scale mcp-gateway=3` | three gateway replicas ([Several replicas](#7-several-replicas)) |
| `docker compose logs -f mcp-gateway`         | the gateway's JSON logs                                          |

[`deploy/README.md`](../deploy/README.md) describes every service, network
and variable of the bundle.

## 4. Install on Kubernetes with Helm

The chart [`fundus-mcp-gateway`](../deploy/charts/fundus-mcp-gateway/README.md)
installs the gateway with several replicas and depends on the platform
chart `fundus-platform`, so one release installs both. Its README is the
reference for every value; the short path:

1. **Evaluation** (everything in the cluster, random secrets): follow
   [Evaluation](../deploy/charts/fundus-mcp-gateway/README.md#evaluation).
   From a checkout, `helm dependency build deploy/charts/fundus-mcp-gateway`
   and install the directory with `ci/evaluation-values.yaml`.
2. **Production:** bring PostgreSQL (with the roles of
   [`deploy/postgres/init/`](../deploy/postgres/init)), Valkey, SpiceDB and
   SMTP, create the platform's and the gateway's Secrets
   ([Secrets](../deploy/charts/fundus-mcp-gateway/README.md#secrets)), and
   install with your values
   ([Production](../deploy/charts/fundus-mcp-gateway/README.md#production),
   [`ci/production-values.yaml`](../deploy/charts/fundus-mcp-gateway/ci/production-values.yaml)).
3. Check: every pod ready, then the first run (below). After the tenant
   exists, `helm test <release>` checks that the MCP endpoint answers `401`
   with its sign-in challenge through the platform.

Three things trip up most installations:

- **Release name.** The defaults name the resources of a release called
  `fundus`; for another name set `origin`, `secretRef` and
  `upstream.protectedHosts` for yours (the chart refuses to render
  otherwise).
- **Platform address.** The gateway verifies every request against the
  platform's JWKS, which the platform serves only under the name of its
  base URL. Pods must resolve that name to the platform, through the
  Ingress or split-horizon DNS
  ([Platform address](../deploy/charts/fundus-mcp-gateway/README.md#platform-address)).
  Otherwise every authenticated request answers `503`.
- **Protected hosts.** `upstream.protectedHosts` must name every Service
  of the release and your SpiceDB; the gateway refuses upstream calls until
  each resolves.

## 5. First run

From a fresh installation to the first protected tool call. Each step is
done in the browser; [`deploy/first-run.sh`](../deploy/first-run.sh) does
the same through the API and is what CI runs.

1. **Create the tenant (operator).** Open the base URL, sign in with an
   address of `platform.operators` and the code mailed to it, and enrol an
   authenticator app (operators always need one). Create the tenant with
   its owner's email address. The owner gets an invitation by mail.
2. **Accept the invitation and acquire the license (owner).** The owner
   opens the invitation link, then **Organisation settings → Products**
   and acquires the MCP Gateway, plan `self-hosted`. The open-source
   edition is free; the license only switches the product on for the
   tenant.
3. **Give permissions (owner).** The built-in `owner` role holds every
   permission. For everyone else create roles in **Organisation settings →
   Roles** with the gateway's permissions and assign them to people or
   teams:

   | Permission                     | For                                                                         |
   | ------------------------------ | --------------------------------------------------------------------------- |
   | `mcp_gateway.use`              | everyone who connects an MCP client or opens the gateway in the console     |
   | `mcp_gateway.manage_servers`   | the platform team: register servers, build virtual servers, grant tools     |
   | `mcp_gateway.approve_servers`  | security: approve servers and changed tool definitions, switch observe mode |
   | `mcp_gateway.use_kill_switch`  | security on call: stop a server, a tool or a person                         |
   | `mcp_gateway.read_audit`       | security, compliance, internal audit: read and export the audit log         |
   | `mcp_gateway.reidentify_audit` | named people for re-identification; two of them are needed per case         |

   Give `read_audit`, `reidentify_audit`, `use_kill_switch` and tenant
   administration to different people where you can; the
   [data protection guide](./data-protection.md#6-who-can-see-what)
   explains why.

4. **Set the gateway up** at `<base URL>/mcp-gateway`:
   1. **Overview:** provision the gateway for the tenant (once).
   2. **Servers → Register:** from a catalog template (Jira and
      Confluence; Microsoft 365 and ServiceNow are opt-in,
      [templates](../apps/service-mcp-gateway/README.md#configuration)) or
      with the MCP URL, a tool prefix, an owner and the credential mode:
      none, a shared secret reference (`vault://…`, `azkv://…`), a
      dynamic Vault secret, or OAuth per person. The gateway discovers the
      tools and pins each definition by its hash. With
      `approve_servers` the server is approved on registration; otherwise
      it waits in **Approvals**.
   3. **Virtual servers → New:** pick tools from approved servers. The
      virtual server's MCP URL is
      `<base URL>/api/mcp-gateway/mcp/<slug>`.
   4. **Access:** grant tools to people, teams or service accounts, or
      switch a server to observe mode to see who would be blocked before
      you enforce. See [Known limitations](#12-known-limitations) for the
      grant in this release.
5. **Connect the first client.** Give the MCP URL to a person with
   `mcp_gateway.use`; the [user guide](./user-guide.md) shows Claude,
   Cursor and VS Code. The client signs the person in through the
   browser; no token is copied by hand.
6. **Check the audit log.** Every call, allowed or refused, has an audit
   record (`GET /api/mcp-gateway/v1/audit-records`; the console's **Audit** page follows) and an
   event, which you can forward to a SIEM ([SIEM forwarding](./siem-forwarding.md)).

To script this, run `first-run.sh` once against a fresh installation; its
header lists its variables:

```bash
cd deploy
MCP_SERVER_URL=https://mcp.example.com/mcp \
  FUNDUS_PSQL="docker compose exec -T postgres psql -U postgres -d fundus" \
  ./first-run.sh
```

## 6. Configuration reference

`fundus.config.yaml` is the installation's one configuration file
([ADR G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md)
§3). Every platform and gateway replica mounts it read-only at
`/etc/fundus/fundus.config.yaml` (`FUNDUS_CONFIG` names another path) and
reads its own section: the platform `platform`, the gateway
`products.mcp-gateway`. The gateway refuses to start with an invalid
section and names the key.

**Secrets by reference.** A secret is never written into the file. Write
`${env:NAME}` (an environment variable of the container) or
`${file:/path}` (a mounted file, e.g. from a Vault Agent or the Secrets
Store CSI driver). Because the gateway reads the whole `products` section,
the references of other products under `products` must resolve in its
environment too.

**Durations** are written as a number with a unit: `500ms`, `30s`, `5m`,
`24h`, `7d`. Timer durations (marked _timer_) are at most `24d`.

The gateway must also be registered in the platform's section, so the
platform proxies to it:

```yaml
platform:
  products:
    - slug: mcp-gateway
      origin: http://mcp-gateway:3000 # every gateway replica (a Service or DNS name)
      secret: ${env:MCP_GATEWAY_PLATFORM_SECRET} # the same value as the gateway's platform.clientSecret
      plans:
        - id: self-hosted
          name: Self-hosted
```

### `products.mcp-gateway`

Required keys are in **bold**. The
[service README](../apps/service-mcp-gateway/README.md#configuration) shows
the whole section as one YAML example.

| Key                                                   | Default                               | Meaning                                                                                                                                                                                                  |
| ----------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `logLevel`                                            | `info`                                | `debug`, `info`, `warn` or `error`                                                                                                                                                                       |
| `platform.tenancy`                                    | `single`                              | The platform's `tenancy.mode`: one tenant on `baseUrl`, or one subdomain per tenant (`multi`)                                                                                                            |
| **`platform.baseUrl`**                                |                                       | The platform's `baseUrl` (or base host in `multi`); the issuer of every JWT the gateway accepts                                                                                                          |
| `platform.url`                                        | `baseUrl`                             | Where the gateway reaches the platform's JWKS and API, if not at `baseUrl`; must answer under the name of `baseUrl`                                                                                      |
| **`platform.clientSecret`**                           |                                       | The gateway's client credentials at the platform (reference); the same value as the registration's `secret`                                                                                              |
| **`database.url`**                                    |                                       | PostgreSQL URL of the application role (`mcp_gateway_app`: owns no table, no `BYPASSRLS`)                                                                                                                |
| **`database.ownerUrl`**                               |                                       | PostgreSQL URL of the migration role (`mcp_gateway_owner`: creates the schema `mcp_gateway`, owns its tables)                                                                                            |
| `database.poolSize`                                   | `10`                                  | Connections of the application role per replica                                                                                                                                                          |
| `database.exportPoolSize`                             | `2`                                   | Extra connections per replica for audit exports; each running export holds one                                                                                                                           |
| **`valkey.url`**                                      |                                       | `redis://[user:password@]host:port[/db]` or `rediss://…`, shared by every replica                                                                                                                        |
| `http.validateResponses`                              | `false`                               | Validate every response against its schema (tests only)                                                                                                                                                  |
| `http.trustedProxies`                                 | `[]`                                  | Proxies whose `X-Forwarded-For` names the client address in logs                                                                                                                                         |
| `durations.readinessTimeout`                          | `2s`                                  | How long one readiness check may take                                                                                                                                                                    |
| `durations.idempotencyRetention`                      | `24h`                                 | How long the answer to an `Idempotency-Key` is kept and replayed                                                                                                                                         |
| `outbox.batchSize`                                    | `20`                                  | Events and relationship changes one replica delivers to the platform at once                                                                                                                             |
| `outbox.maxAttempts`                                  | `10`                                  | Attempts before a message is kept as `dead` for inspection                                                                                                                                               |
| `outbox.poll`, `.retry`, `.lease`                     | `1s`, `5s`, `1m`                      | _timer_. Pause when nothing is due; first retry (doubled each time); how long a replica keeps a claimed message                                                                                          |
| `outbox.retention`                                    | `7d`                                  | How long delivered messages are kept                                                                                                                                                                     |
| `definitionChecks.interval`                           | `5m`                                  | _timer_. Time between two checks of an approved or blocked server's tool definitions against their pinned hashes                                                                                         |
| `definitionChecks.poll`, `.lease`                     | `10s`, `2m`                           | _timer_. Pause when no check is due; how long a replica keeps a claimed check (above `upstream.discoveryTimeout`)                                                                                        |
| `definitionChecks.batchSize`                          | `10`                                  | Checks one replica runs side by side                                                                                                                                                                     |
| `upstream.allowHttp`                                  | `false`                               | Allow `http` upstream URLs (tests only)                                                                                                                                                                  |
| `upstream.allowLoopback`                              | `false`                               | Allow upstream servers on loopback (development only; exposes the gateway's own loopback services)                                                                                                       |
| `upstream.timeout`, `.maxTimeout`                     | `60s`, `60s`                          | _timer_. Default timeout per upstream request; the most a server may be given                                                                                                                            |
| `upstream.discoveryTimeout`                           | `25s`                                 | _timer_. Tool discovery on registration or URL change; keep it a few seconds below the platform proxy's timeout                                                                                          |
| `upstream.responseSizeLimit`, `.maxResponseSizeLimit` | 10 MiB                                | Default and largest size of one upstream answer, in bytes                                                                                                                                                |
| `upstream.protectedHosts`                             | `[]`                                  | **The upstream allow-list's counterpart:** hosts upstream servers must never reach, e.g. SpiceDB and every Service of the installation. The database, Valkey and the platform are always protected       |
| `upstream.addressRefresh`                             | `1m`                                  | _timer_. How often protected hosts are resolved again                                                                                                                                                    |
| `upstream.nat64Prefixes`                              | `[]`                                  | Your network's NAT64 `/96` prefixes, checked as the IPv4 address they carry                                                                                                                              |
| `mcp.requestBodyLimit`                                | `1048576`                             | Bytes of one MCP request; `413` above                                                                                                                                                                    |
| `mcp.streamHeartbeat`                                 | `15s`                                 | _timer_. Keep-alive on a forwarded call's stream; below the platform proxy's idle timeout                                                                                                                |
| `templates.files`                                     | `[]`                                  | JSON files with your own catalog templates, next to the shipped ones ([ADR 0010](./decisions/0010-catalog-templates.md))                                                                                 |
| `secrets.vault`                                       | unset                                 | HashiCorp Vault for `vault://` references and dynamic secrets: `address`, `namespace`, `auth` (`token`, `approle`, `kubernetes`), `tenants`, `mounts` (`kv` or `dynamic`), `cacheTtl` (`30s`), `timeout` |
| `secrets.azureKeyVault`                               | unset                                 | Azure Key Vault for `azkv://` references: `cloud`, `auth` (`workloadIdentity`, `managedIdentity`, `clientSecret`, `clientCertificate`), `vaults` with their `tenants` and `secretPrefix`                 |
| `secrets.static`                                      | `[]`                                  | References answered from configuration (`reference`, `value` as `${env:…}`, `tenantIds`), for installations without a vault and only for a scheme no provider above serves                               |
| **`audit.pseudonymKeys`**                             |                                       | One entry per key version: `version`, `key` (base64 of 32 random bytes, `openssl rand -base64 32`), `tenantIds` (exactly one with `multi`). Back it up like the database                                 |
| **`audit.erasureJournal.url`, `.ownerUrl`**           |                                       | The erasure journal: a PostgreSQL database of its own, never the gateway's, with an application and a migration role ([Backups](#9-backups-and-restore))                                                 |
| `audit.sweeper.poll`, `.grace`                        | `30s`, `2m`                           | _timer_. Records left `in_flight` (a lost replica) are finalised as `unknown` after `upstream.maxTimeout` plus `grace`                                                                                   |
| `audit.sweeper.batchSize`                             | `50`                                  | Records one replica finalises per round                                                                                                                                                                  |
| `audit.reidentification.revealWindowHours`            | `24`                                  | 1 to 168: how long after approval the requester may reveal an identity, once                                                                                                                             |
| `audit.reidentification.sweepInterval`                | `1m`                                  | _timer_. How often requests and approvals past their deadline are closed                                                                                                                                 |
| `audit.reidentification.restoredAt`                   | unset                                 | Set after restoring a backup, before the gateway serves again ([Backups](#9-backups-and-restore)); leave it set                                                                                          |
| `connections.encryptionKeys`                          | unset                                 | Key ring for people's OAuth tokens: `active` and `keys` (each base64 of 32 bytes by reference). Without it nobody can connect an account                                                                 |
| `connections.authorizationTtl`                        | `10m`                                 | _timer_. How long a person may take to sign in at the target system                                                                                                                                      |
| `connections.allowedHosts`                            | unset (any host that is not internal) | The only OAuth authorization servers the gateway calls, e.g. `auth.atlassian.com`. Set it, or use an egress proxy                                                                                        |
| `telemetry.prometheus`                                | unset (off)                           | `host` (`127.0.0.1`) and `port` (`9464`) of `/metrics`, without authentication; `0.0.0.0` to scrape from outside the container                                                                           |
| `telemetry.otlp`                                      | unset (off)                           | `endpoint`, `headers` (secrets by reference), `exportInterval` (`10s`), `sampleRatio` (`1`): traces and metrics over OTLP/HTTP                                                                           |

**Providers and the upstream allow-list.** The gateway has no list of
_allowed_ upstream hosts: an administrator approves each server, and
`upstream.protectedHosts` plus the built-in guard keep upstream requests
away from loopback, link-local (cloud metadata) and the installation's own
services. Private networks stay reachable; restrict egress with firewalls
or network policies where you need to. People's OAuth connections can be
limited to named authorization servers with `connections.allowedHosts`.
A secret reference is resolved for the server's tenant right before each
upstream request; values are never stored, logged or returned.

## 7. Several replicas

Both the platform and the gateway are stateless; run at least two replicas
of each.

- **Shared state.** PostgreSQL holds everything durable; the gateway's
  Valkey holds `Idempotency-Key` answers. Its outbox, definition checks and
  sweepers are claimed with leases, so any replica can serve any request
  and pick up any background work.
- **Starting together.** Each replica migrates at start under a PostgreSQL
  advisory lock: the first applies the migrations, the others wait, and
  each becomes ready (`/health/ready`) once migrated.
- **Compose:** `MCP_GATEWAY_REPLICAS` and `PLATFORM_REPLICAS` in `.env`, or
  `docker compose up -d --scale mcp-gateway=3`. The platform reaches every
  replica at `http://mcp-gateway:3000`, which Docker's DNS answers with all
  of them; the proxy finds new platform replicas within 5 seconds.
- **Helm:** `replicaCount` (default 2, on different nodes, with a
  PodDisruptionBudget of one).
- **Sizing.** The target of 1.0 is under 20 ms p95 and 50 ms p99 added
  latency at 500 calls/s per gateway instance. The platform needs about
  5 ms CPU per checked call, and SpiceDB should have its own PostgreSQL at
  that load ([ADR 0004](./decisions/0004-call-path-capacity-and-event-delivery.md),
  [benchmark](../deploy/README.md#benchmark)).

## 8. Upgrades and migrations

1. Read the release notes (`CHANGELOG.md` of `@funduslabs/service-mcp-gateway`)
   for configuration changes and the required platform version (the
   manifest's `requiredPlatformVersion`).
2. **Back up** ([Backups](#9-backups-and-restore)).
3. Upgrade the platform first when the release needs a newer one, then the
   gateway:
   - Compose: set `FUNDUS_MCP_GATEWAY_IMAGE` (or `git pull` for a build
     from the checkout), then `docker compose pull` and
     `docker compose up -d --no-build` (`up -d --build` for a checkout);
   - Helm: `helm upgrade <release> … --version <new>`.
4. Migrations run by themselves when the first new replica starts, under
   the advisory lock. They are **forward only**: a rollback to an older
   image after a migration means restoring the backup.
5. `./check-health.sh` (compose) or the readiness of every pod.

The platform re-reads the gateway's manifest at start and every minute; a
new console version is served once every platform replica has read it.

## 9. Backups and restore

| What                                   | Where                                                   | How                                                                                     |
| -------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Database `fundus`                      | platform and gateway data, audit records, pseudonym map | `pg_dump --format=custom`, or your PostgreSQL backups                                   |
| Database `spicedb`                     | relationships: grants, approvals, kill switches, roles  | back it up **at the same time** as `fundus`; the two must match                         |
| Database `mcp_gateway_journal`         | the erasure journal of people who were deleted          | backed up **separately**, never restored together with an older `fundus`                |
| `.env` (compose) or the Secrets (Helm) | passwords and keys                                      | a secret store; `MCP_GATEWAY_PSEUDONYM_KEY_V1` and the connection key are irreplaceable |
| `fundus.config.yaml`                   | configuration                                           | version control                                                                         |

The gateway's Valkey holds only idempotency answers and needs no backup.

**Why the journal is apart.** When a person is deleted, their pseudonym
mapping is deleted and the journal remembers that it was. A restored
backup of `fundus` would bring the mapping back; the journal, which is
newer, keeps it unusable. So keep the journal for at least as long as your
longest backup of `fundus` is kept, and never roll it back to the time of
a `fundus` backup.

**Back up (compose):**

```bash
cd deploy
docker compose exec -T postgres pg_dump -U postgres --format=custom fundus > fundus.dump
docker compose exec -T postgres pg_dump -U postgres --format=custom spicedb > spicedb.dump
docker compose exec -T postgres pg_dump -U postgres --format=custom mcp_gateway_journal > journal.dump   # kept apart
```

**Restore (compose), tested on the bundle:**

```bash
docker compose stop mcp-gateway platform spicedb
docker compose exec -T postgres psql -U postgres -c "drop database fundus with (force)" -c "drop database spicedb with (force)"
docker compose exec -T postgres pg_restore -U postgres --create --dbname=postgres --exit-on-error < fundus.dump
docker compose exec -T postgres pg_restore -U postgres --create --dbname=postgres --exit-on-error < spicedb.dump
```

- `--create` recreates the database with its grants (`connect`, `create`
  for the owner roles). Restoring into a database created by hand loses
  them, and the platform then fails with `database migrations failed;
  retrying`.
- The roles are cluster-wide and not part of a dump. On a new cluster,
  create them first: with the bundle, start `postgres` on an empty volume
  with the same `.env`, which runs `postgres/init/`.
- **Before the gateway serves again**, set the time of the restore in
  `fundus.config.yaml`:

  ```yaml
  products:
    mcp-gateway:
      audit:
        reidentification:
          restoredAt: 2026-12-03T05:00:00Z # when you restored; leave it set
  ```

  Every re-identification requested before that time is closed as
  `restored`, so an approval that was already used after the backup cannot
  be used again.

Then `docker compose up -d` and `./check-health.sh`. With Helm the same
applies to your PostgreSQL service and `restoredAt` in the chart's
`config.sections`.

**Retention of backups** bounds how long deleted data survives: a deleted
audit record or pseudonym mapping stays in every backup until that backup
expires. State your backup retention in your records of processing
([data protection guide](./data-protection.md#7-deletion)).

## 10. Health, logs and metrics

| Endpoint                    | On                      | Answers                                                                                                                                                                                        |
| --------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health/live`          | each replica, port 3000 | `{"status":"pass"}` while the process runs                                                                                                                                                     |
| `GET /health/ready`         | each replica, port 3000 | `pass` once migrated and connected: `postgres:connection`, `postgres:migrations`, `valkey:connection`, and `vault:connection` or `azure-key-vault:connection` when configured; `503` otherwise |
| `GET /version`              | each replica            | name, version and API versions                                                                                                                                                                 |
| `GET /fundus-manifest.json` | each replica            | the manifest the platform reads                                                                                                                                                                |
| `GET /metrics`              | `telemetry.prometheus`  | Prometheus metrics, no authentication; keep the port inside the network                                                                                                                        |

These endpoints are reached at the replica directly (the images' health
check and Kubernetes probes use them), not through the platform. The
platform's own `/health/ready` is at the base URL.

**Metrics** (OpenTelemetry names; Prometheus replaces dots with
underscores):

| Metric                          | What                                                             |
| ------------------------------- | ---------------------------------------------------------------- |
| `http.server.request.duration`  | every request of the gateway, by route and status                |
| `mcp_gateway.authz.duration`    | the permission check of `tools/list` and `tools/call` in SpiceDB |
| `mcp_gateway.upstream.duration` | requests to upstream MCP servers, per server                     |

The two `mcp_gateway.*` histograms appear after the first MCP request. With
`telemetry.otlp` the same metrics and the request traces go to your
collector.

**Logs** are JSON lines on stdout, one per request (`requestId`,
`traceId`, method, path, status, duration) plus warnings and errors. They
name a person only by pseudonym. The platform's access log names the
person of every request with the same `traceId`, so whoever reads both can
link a pseudonym to a person: treat log access like audit access
([data protection guide](./data-protection.md#5-what-remains-linkable)).

## 11. Troubleshooting

| Symptom                                                                                                                                                                                  | Cause and fix                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docker compose up` fails with `Pool overlaps with other one on this address space`                                                                                                      | Another Docker network uses `10.89.251.0/24`. Change the subnet and `ip_range` of `networks.fundus` and the proxy's `ipv4_address` in `compose.yaml`, and `platform.http.trustedProxies` in `fundus.config.yaml`, to a free `/24`; or remove the other network |
| `check-health.sh`: `… is not in every network it needs` or `The platform did not register the gateway as available`; platform log `a product manifest could not be used`, `fetch failed` | Compose older than 2.20 attached the second replica to only one network. Upgrade Compose (`docker compose version`), then `docker compose down` and `up -d`                                                                                                    |
| Every console page of the gateway or every MCP request answers `503`                                                                                                                     | The gateway cannot reach the platform's JWKS under the name of `baseUrl` ([Platform address](../deploy/README.md#configuration)); or the platform has not registered the gateway yet (wait a minute after start)                                               |
| The platform answers `404` for `/mcp-gateway` or `/api/mcp-gateway/…`                                                                                                                    | No tenant yet, or the tenant has not acquired the MCP Gateway (first run, steps 1 and 2)                                                                                                                                                                       |
| A server registration fails with an address error                                                                                                                                        | The URL is `http` (set `upstream.allowHttp` only for tests), on loopback, link-local, or a protected host                                                                                                                                                      |
| A call answers `-31004` `credential_unavailable`                                                                                                                                         | The gateway could not resolve the server's secret reference; the message names the provider's code (Vault policy, login, missing secret) and `/health/ready` the provider's connection                                                                         |
| A call answers `-31004` `connection_missing` with "cannot store yet"                                                                                                                     | `connections.encryptionKeys` is not configured                                                                                                                                                                                                                 |
| The platform logs `database migrations failed; retrying` after a restore                                                                                                                 | The database was restored without its grants; restore with `pg_restore --create` ([Backups](#9-backups-and-restore))                                                                                                                                           |
| The gateway does not start: a configuration error                                                                                                                                        | The message names the key; for `${env:…}` check the container's environment                                                                                                                                                                                    |

## 12. Known limitations

These hold for the current release and are tracked for the first one:

- **Granting a tool does not work against `fundus-platform` 0.2.1.**
  Approving a server writes relationships with a wildcard subject
  (`mcp_gateway/server#approved@user:*`), which this platform version
  refuses, so a grant answers `404` and a tool is listed to nobody. Every
  call is refused with `-31001` and recorded as `denied`. Registration,
  approval, virtual servers, client sign-in, the audit log and event
  forwarding work. The fix belongs in the platform
  ([ADR 0021](./decisions/0021-client-setup-and-sign-in-end-to-end.md) §6).
- **The MCP endpoint serves tools only:** `tools/list` and `tools/call`.
  Prompts, resources, completion and sampling, which the scope lists, are
  not served yet.
- **Deleting a user does not yet erase their pseudonym mapping**
  automatically, and **audit records are not yet deleted after a retention
  period**; see [Data and pseudonymisation](./data-protection.md#7-deletion)
  for what that means until they ship.
- **The console's audit page** is being built; the audit API behind it
  works (`/v1/audit-records`, its export, `/v1/reidentifications`).
- **No published gateway image or chart yet** ([Before you start](#2-before-you-start)).
