# Open-source bundle

> The [operator guide](../.docs/operator-guide.md) walks through installing,
> configuring, upgrading and backing up the gateway; this page is the
> reference of the bundle itself.

The MCP Gateway self-hosted with Docker Compose: the Fundus platform 0.85.0
(the published images `service-platform` 0.85.0, its gateway
`service-gateway` 0.85.0, its host page `app-platform` 0.85.0 and its SMTP
mail service `service-smtp-mail` 0.85.0) and the
gateway's two images, `service-mcp-gateway` and `module-mcp-gateway`, two
replicas each, with PostgreSQL,
SpiceDB, one Valkey with an ACL user per service, and Mailpit. One tenant on `http://fundus.localhost:3000`,
which the platform's first start creates, and Mailpit, which catches every
mail the SMTP mail service sends ([Mail](#mail)). Inside, every service reaches the others over mutual TLS with
certificates of the bundle's own authority. It is built on the platform's
compose setup (`deploy/compose` of `fundusstack`).

PostgreSQL, SpiceDB and Valkey run as single instances without high
availability; production installations bring their own managed services
and run on Kubernetes with the umbrella [Helm chart](./charts/fundus-mcp-gateway/README.md).

| Service              | What it is                                                                                                                                                                     | Reached at                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| `proxy`              | Caddy: the one published port, in front of the platform's gateway                                                                                                              | `http://fundus.localhost:3000`               |
| `gateway`            | `ghcr.io/funduslabs/service-gateway:0.85.0`: every request passes it                                                                                                           | through `proxy`                              |
| `platform`           | `ghcr.io/funduslabs/service-platform:0.85.0`, 2 replicas (`PLATFORM_REPLICAS`)                                                                                                 | through `gateway`                            |
| `app-platform`       | `ghcr.io/funduslabs/app-platform:0.85.0`: the host page as static files, over mutual TLS to `gateway` alone                                                                    | through `gateway`                            |
| `mcp-gateway`        | The image `service-mcp-gateway` (`apps/service-mcp-gateway`), 2 replicas (`MCP_GATEWAY_REPLICAS`)                                                                              | through `gateway`: `/api/mcp-gateway/…`      |
| `mcp-gateway-module` | The image `module-mcp-gateway` (`apps/module-mcp-gateway`): the console module as static files, over mutual TLS to `gateway` alone, 2 replicas (`MCP_GATEWAY_MODULE_REPLICAS`) | through `gateway`: `/_modules/mcp-gateway/…` |
| `postgres`           | PostgreSQL 18: database `fundus` (schemas `platform` and `mcp_gateway`), databases `spicedb` and `mcp_gateway_journal`                                                         | `docker compose exec postgres …`             |
| `spicedb`            | SpiceDB on PostgreSQL (`spicedb-migrate` migrates its datastore first)                                                                                                         | inside only                                  |
| `valkey`             | Valkey of the installation, one ACL user per service: `platform` (realtime fan-out, the JWTs its gateway caches), `mcp-gateway` (keys `mcp-gateway:*` only)                    | inside only                                  |
| `smtp-mail`          | `ghcr.io/funduslabs/service-smtp-mail:0.85.0`: the mail service, which the platform hands every mail to and which sends it over SMTP ([Mail](#mail))                           | the platform only                            |
| `mailpit`            | Mailpit: catches the sign-in codes and invitations the SMTP mail service sends                                                                                                 | `http://localhost:8025`                      |

## Run it

From empty volumes to a registered MCP server, on a Mac with Docker Desktop
or colima. The first start creates the tenant of `setup`, invites its owner
and provisions the MCP gateway for it, so no API call is needed.

```bash
cd deploy
docker compose version      # 2.40 or later; with colima: brew install docker-compose docker-buildx, link both into ~/.docker/cli-plugins
gh auth token | docker login ghcr.io -u <github-user> --password-stdin   # the platform's images are private for now
FUNDUS_ORGANISATION="Acme" FUNDUS_OWNER_EMAIL=you@example.com ./generate-env.sh
docker compose up -d --build   # NPM_READ_TOKEN set: builds the gateway's two images from this checkout
./check-health.sh              # a few minutes on the first start
```

1. Open Mailpit at <http://localhost:8025>: the mail "You are invited to
   Acme" went to `FUNDUS_OWNER_EMAIL`. Open its link, sign in with the
   code that Mailpit catches next, and set up the authenticator app if asked.
2. Open the console at <http://fundus.localhost:3000/mcp-gateway> and
   register an MCP server under "Servers". It is approved on registration,
   since the owner holds every permission.

`docker compose down` stops it and keeps the data; `docker compose down -v`
deletes the data too, and the next `up` starts again at the invitation.
The organisation, the owner and the address are read from `.env`
(`FUNDUS_ORGANISATION`, `FUNDUS_OWNER_EMAIL`, `FUNDUS_ADDRESS`,
`FUNDUS_SCHEME`); `generate-env.sh` writes those that are set when it runs,
and `.env.example` lists them. The organisation and the owner count only at
the first start.

### Behind a reverse proxy

On a single small server, keep the bundle on `127.0.0.1:3000` and let a
reverse proxy on the same machine terminate TLS and forward to it, with
`Host`, `X-Forwarded-For` and `X-Forwarded-Proto` set (Caddy, nginx and
Traefik do this by default). Before the first start, set the public address
in `.env`, and send mail through a real mail server instead of Mailpit
([Mail](#mail)):

```bash
FUNDUS_ADDRESS=mcp.example.com
FUNDUS_SCHEME=https
```

## Start

Needs Docker Engine 28 or later with Compose 2.40 or later, and `openssl`,
`curl`, `git` and `jq`. Older Compose versions can attach a service to only one of
its networks; older engines on Linux let other machines on your local
network reach ports published on `127.0.0.1`, such as Mailpit's, which holds
sign-in codes. Until the images and packages move to public registries, you also need a classic GitHub personal access token with
`read:packages` for the `funduslabs` organisation, and a read-only npm token of the `fundusstack` organisation.

The platform's four images are pinned in `compose.yaml` by version and
digest (`FUNDUS_PLATFORM_IMAGE`, `FUNDUS_GATEWAY_IMAGE`,
`FUNDUS_APP_PLATFORM_IMAGE` and `FUNDUS_SMTP_MAIL_IMAGE` override them). The host page (sign-in,
administration) comes from `app-platform`, which serves it over mutual TLS
to the platform's gateway alone and starts before it, as fundusstack's
`deploy/compose` does.

```bash
cd deploy
docker compose version                   # 2.40 or later
./generate-env.sh                        # writes .env, the master key files and certificates/ (or: cp .env.example .env and fill it in)
docker login ghcr.io -u <github-user>    # password: the token; pulls the platform's images
export NPM_READ_TOKEN=<npm-token>        # installs the @fundusstack packages while building the gateway image
docker compose up -d --build             # builds fundus-mcp-gateway:dev and module-mcp-gateway:dev from this checkout
./check-health.sh                        # waits until every replica is healthy
```

`docker compose up -d --build` rebuilds the gateway's images after a change;
the token reaches the builds as a secret and never an image.

To run published gateway images instead, set `FUNDUS_MCP_GATEWAY_IMAGE` and
`FUNDUS_MCP_GATEWAY_MODULE_IMAGE` in `.env`, e.g.
`ghcr.io/funduslabs/service-mcp-gateway:<version>` and
`ghcr.io/funduslabs/module-mcp-gateway:<version>`. Each has its own version,
so either can be updated without the other. Pull them and start without
building, so that a failed pull is never replaced by a build
of the checkout under the published name. No `NPM_READ_TOKEN` is needed then.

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
`docker compose down -v` deletes it too. `.env`, the master key files in
`secrets/` and the volumes belong together: `postgres/init/` creates the
roles with the passwords of `.env` only when the volume is empty, and the
master keys encrypt the secrets in it.

To click through every screen with demo data (servers in every state,
virtual servers, grants, a kill switch, observe mode, a few hundred calls
in the audit log), run the [local demo](../.docs/demo.md): `pnpm demo:up` from the repository's root.

## Configuration

[`fundus.config.yaml`](./fundus.config.yaml) is the installation's one
configuration file, mounted read-only into every platform
and gateway replica (`/etc/fundus/fundus.config.yaml`). Each reads its own
section: `platform` (with the gateway under `platform.products` and
`platform.internalSubscribers`) and `products.mcp-gateway`, which the
[service README](../apps/service-mcp-gateway/README.md#configuration)
describes in full. It holds no secrets: every `${env:NAME}` comes from the
container's environment, which `compose.yaml` fills from `.env`. After a
change, `docker compose up -d --force-recreate platform mcp-gateway`. The
platform's gateway reads [`gateway.config.yaml`](./gateway.config.yaml).
Every gateway replica serves its Prometheus metrics on port 9464 of the
bundle's networks (`telemetry.prometheus`); no port is published, so a
Prometheus that scrapes them joins those networks.

| Variable in `.env`                      | Used by                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`                     | the PostgreSQL superuser, only for `postgres/init/`                             |
| `PLATFORM_*`, `SPICEDB_*`               | the platform: its roles, its Valkey user, SpiceDB, its master key file          |
| `MCP_GATEWAY_PLATFORM_SECRET`           | both: the secret of the gateway's service account at the platform               |
| `MCP_GATEWAY_DATABASE_OWNER_PASSWORD`   | the gateway's migration role `mcp_gateway_owner` (owns schema and tables)       |
| `MCP_GATEWAY_DATABASE_APP_PASSWORD`     | the gateway's application role `mcp_gateway_app` (no `BYPASSRLS`)               |
| `MCP_GATEWAY_VALKEY_PASSWORD`           | the gateway's Valkey user `mcp-gateway`, limited to keys `mcp-gateway:*`        |
| `MCP_GATEWAY_JOURNAL_*_PASSWORD`        | the roles of the gateway's erasure journal (database `mcp_gateway_journal`)     |
| `MCP_GATEWAY_CONNECTION_ENCRYPTION_KEY` | the gateway: encrypts people's tokens of their connections                      |
| `MCP_GATEWAY_MASTER_KEY_FILE`           | the gateway: the file of its master key, `secrets/mcp-gateway-master-key`       |
| `MCP_GATEWAY_WEBHOOK_SECRET`            | both: signs the platform events delivered to the gateway                        |
| `MAIL_SIGNING_SECRET`                   | the platform and the mail service: signs every mail ([Mail](#mail))             |
| `MAIL_SERVICE_URL`, `SMTP_PASSWORD`     | optional: another mail service, the login of a real mail server ([Mail](#mail)) |

**Audit log and backups.** The gateway records every tool call under a
pseudonym. The database `mcp_gateway_journal` holds the erasure
journal: back up `fundus` without it, and keep the journal at least as long
as your longest backup of `fundus`. Each tenant's pseudonym key is generated
by the gateway and stored under the tenant's data key, so the master key
below protects it too.

**Credentials of servers and the master key.** A server's shared credential
is a secret of the platform (**Secrets** in the console); the gateway stores
only its reference. People's tokens and the pseudonym keys it encrypts
itself, with a data key per tenant; the master key encrypts the data keys:
`generate-env.sh` writes it to
`secrets/mcp-gateway-master-key`, which Compose mounts as the secret
`mcp_gateway_master_key` (`keyManagement` in `fundus.config.yaml`). Back it
up like the database: without it no token and no pseudonym can be
read. The platform's own master key, which protects its secrets, is
`secrets/platform-master-key` (`platform.keyManagement`). To rotate the
gateway's, see "Data keys" in `apps/service-mcp-gateway/README.md`.

**Deleted people, suspended and deleted tenants.** The platform delivers
`platform.user.*`, `platform.tenant.updated`, `platform.tenant.purge_due`,
`platform.product.*` and the events about secrets to
the gateway (`platform.internalSubscribers`), signed with
`MCP_GATEWAY_WEBHOOK_SECRET`, straight to its origin. A deleted person's
grants, kill switches, connections and pseudonym are erased, a deactivated
person's connections revoked; a suspended tenant's definition checks pause,
as do those of a tenant the gateway is disabled for, until it is active
again; `platform.tenant.purge_due` and
`platform.product.purge_due` of the gateway delete the tenant's data in the
gateway, which then confirms it to the platform. A changed or deleted secret
counts at once in every replica.

**Several replicas.** Both services are stateless. The replicas of each
apply their migrations at start under a PostgreSQL advisory lock, so
replicas that start together apply each migration once, and become ready
once migrated (`/api/mcp-gateway/v1/health/ready`, the images' health check). The gateway's
`Idempotency-Key` records are in Valkey under `mcp-gateway:`, and its outbox is claimed with
leases, so any replica can answer any request. Scale with
`docker compose up -d --scale mcp-gateway=3`; the platform and its gateway
reach every replica at `https://mcp-gateway:3000`, which Docker's DNS answers
with all of them.

**Tenant and platform address.** The tenant's address is
`fundus.localhost:3000` (`setup.address`, `FUNDUS_ADDRESS` in `.env`); its
issuer `<FUNDUS_SCHEME>://<FUNDUS_ADDRESS>/` is the gateway's
`platform.baseUrl`, which `compose.yaml` derives from the same two variables.
The gateway calls the platform at its internal address
`https://platform:3000` (`platform.internalAddress`,
`products.mcp-gateway.platform.internalUrl`), where the platform takes the
tenant from the JWT.

## Mutual TLS

Inside the bundle every service reaches the others over mutual TLS only, as
in every installation of the current platform: the platform and the MCP
gateway serve only HTTPS and answer no request without a client certificate
of the bundle's internal authority but their health checks (and, at the MCP
gateway, the platform's signed deliveries of its events, which it posts
without one). `./generate-env.sh` runs
[`./generate-certificates.sh`](./generate-certificates.sh), fundusstack's
script, which writes to `certificates/` (ignored by git):

| Folder                  | What                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `authority/`            | The internal authority: `ca.crt` and its key `ca.key`, which no container mounts               |
| `platform/`             | The platform's certificate for `platform` (server and client)                                  |
| `gateway/`              | The certificate of the platform's gateway for `gateway` (server of the way out and client)     |
| `app-platform/`         | The certificate of the host page for `app-platform` (server)                                   |
| `products/mcp-gateway/` | The MCP gateway's certificate for `mcp-gateway` (server and client), `http.tls` of its section |
| `modules/mcp-gateway/`  | The module's certificate for `mcp-gateway-module` (server), `tls` of `moduleMcpGateway`        |

The certificates are valid for 90 days. Run `./generate-certificates.sh`
again to renew them: it keeps the authority, and every service reads the new
files within a minute, without a restart. The platform trusts the internal
authority for its deliveries to the MCP gateway through
`NODE_EXTRA_CA_CERTS`.

**Networks** (`fundus-mcp-gateway_…`). The gateway runs with a read-only root
file system, no capabilities and only the networks it needs. Its networks
are `internal`, without a route outside: it reaches MCP servers and their
sign-in servers only through the way out of the platform's gateway
(`wayOut.url` in `fundus.config.yaml`), which never reaches the bundle's own
networks.

| Network    | Who is in it                                    | Why                                                                                           |
| ---------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `fundus`   | `proxy`, `gateway`, `platform`, `mcp-gateway`   | the platform's gateway forwards; the MCP gateway calls the platform and the way out; internal |
| `database` | `postgres`, `mcp-gateway`                       | the gateway's schema; internal                                                                |
| `gateway`  | `mcp-gateway`, Valkey                           | the gateway's ACL user, which reaches keys `mcp-gateway:*` only; internal                     |
| `platform` | `platform`, `postgres`, SpiceDB, Valkey         | never the gateway                                                                             |
| `mail`     | `platform`, `smtp-mail`                         | only the platform hands mails to the mail service, which takes sign-in codes; internal        |
| `smtp`     | `smtp-mail`, Mailpit                            | only the mail service reaches Mailpit, which holds them; not internal, for a real mail server |
| `exchange` | `gateway`, Valkey                               | the platform's gateway caches its JWTs in Valkey                                              |
| `host`     | `gateway`, `app-platform`, `mcp-gateway-module` | only the platform's gateway fetches the host page and the module                              |
| `edge`     | `proxy`                                         | the published port                                                                            |

The networks have fixed subnets, `10.89.250.0/24` (`fundus`) to
`10.89.255.0/24`, `10.89.247.0/24` (`mail`) and `10.89.248.0/24` (`smtp`),
which the way out of the platform's gateway never reaches
(`wayOut.clusterNetworks` in `gateway.config.yaml`). The proxy
(`10.89.250.10`) and the platform's gateway (`10.89.250.11`) have fixed
addresses, which `trustedProxies` of the gateway, the platform and the MCP
gateway trust. If a subnet clashes with a network of yours
(`docker compose up` fails with `Pool overlaps with other one on this
address space`), change it in `compose.yaml` together with those addresses
and `clusterNetworks`. A project started with the subnets of an earlier
bundle needs one `docker compose down` (the data stays).

## Mail

The platform hands every mail (sign-in codes, invitations, welcome mails,
the reminder of deletions) to one **mail service**, through an encrypted
queue of its own: a mail waits there until the mail service takes it, and
is tried again until it expires. The platform knows no SMTP. It signs every
mail with `MAIL_SIGNING_SECRET` of `.env`, which the mail service checks
(`platform.mail.service` in `fundus.config.yaml`). The mail service and its
mail server can read sign-in codes and invitation links: trust them like the
platform. That is why only the platform reaches the mail service (network
`mail`) and only the mail service reaches Mailpit (network `smtp`), and why
the MCP gateway reaches neither; `check-health.sh` fails when it does.

**SMTP (the default).** The bundle runs the SMTP mail service `smtp-mail`,
which hands every mail to Mailpit. For a real mail server, set it in
[`smtp-mail.config.yaml`](./smtp-mail.config.yaml) (every key:
`extensions/service-smtp-mail/README.md` of fundusstack), put the password
in `.env` as `SMTP_PASSWORD`, and restart the service with
`docker compose up -d --force-recreate smtp-mail`:

```yaml
extensions:
  smtp-mail:
    signingSecret: ${env:MAIL_SIGNING_SECRET}
    smtp:
      host: smtp.example.com
      port: 587 # 465 with tls: implicit
      user: fundus
      password: ${env:SMTP_PASSWORD}
```

Keep TLS required (the default): only Mailpit needs `isTlsRequired: false`.
Mails the mail service could not hand over wait in the platform's queue and
are sent once it can.

**A mail service of your own.** Any service of the platform's mail service
contract (`.docs/mail-service.md` of fundusstack) replaces it by
configuration alone. Set its address in `.env` and start the bundle without
`smtp-mail`; it checks the same `MAIL_SIGNING_SECRET`:

```bash
MAIL_SERVICE_URL=https://mail.example.com/fundus   # in .env
docker compose up -d --scale smtp-mail=0
```

The platform reaches it over its network `platform`. A mail service in a
container of its own joins the network `mail` instead, never one of the MCP
gateway's.

**Upgrading from a bundle before the platform 0.77.0.** `platform.mail.smtp`
is gone. Add a signing secret to `.env` before `docker compose up`, and move
the SMTP settings of `fundus.config.yaml` to `smtp-mail.config.yaml`:

```bash
echo "MAIL_SIGNING_SECRET=whsec_$(openssl rand -base64 32)" >> .env
```

## First run

From a fresh installation to the first protected tool call. Each step is
what the console does, and [`first-run.sh`](./first-run.sh) does the same
steps through the API, in this order; CI runs it on this bundle and on the
Helm chart (FUN-107). `P` is `http://fundus.localhost:3000/api/platform/v1`,
`G` is `http://fundus.localhost:3000/api/mcp-gateway/v1`; sign-in codes
arrive in Mailpit (`http://localhost:8025`).

1. **The owner accepts the invitation.** The platform's first start created
   the one tenant of `setup` (`FUNDUS_ORGANISATION`, default `Example`) and
   invited its owner, `FUNDUS_OWNER_EMAIL` (default `owner@example.com`), by mail ("You are invited to Example"). The owner
   opens the invitation link (`POST P/auth/invitation-acceptances`), which signs
   them in. If the invitation did not arrive or has expired, send it again:
   `docker compose exec platform node .output/commands/index.mjs send-owner-invitation`.
   Every product of `platform.products`, the MCP Gateway among them, is
   enabled for the tenant at each start (`GET P/organization/products`).
   Enabling the MCP Gateway provisions its
   gateway for the tenant (`platform.product.enabled`), so the console is
   ready at the first sign-in. The built-in `owner` role holds every
   permission, `mcp-gateway.use` and the console permissions
   (`mcp-gateway.manage_servers`, `mcp-gateway.approve_servers`, …)
   included; give other people a role with them. To forward the gateway's
   events of changes of state (approvals, grants, kill switches, …),
   subscribe a tenant webhook to `mcp-gateway.*` in the organisation
   settings (`POST P/webhook-subscriptions`); the platform signs each
   delivery with the subscription's secret (Standard Webhooks) and posts it
   through the way out of its gateway, which never reaches the bundle's own
   networks. Its URL must be `https` unless `platform.webhooks.isHttpAllowed` is
   on.
2. **The owner sets the gateway up** in the console at
   `http://fundus.localhost:3000/mcp-gateway`: registers the MCP server (`POST G/servers`; approved
   on registration, since the owner holds `approve_servers`), bundles one of
   its tools (`GET G/servers/{id}/tools`) in a virtual server
   (`POST G/virtual-servers`) and grants that tool to themself
   (`POST G/permissions`). The MCP gateway reaches the server, and the
   sign-in server of one people connect their accounts to, only through
   the way out of the platform's gateway: an address in the bundle's
   networks, on loopback or of a cloud's metadata service is refused, and
   a server that asks for a client certificate gets the tenant's. The
   client setup of the virtual server
   (`GET G/catalog/virtual-servers/{id}/client-setup`) shows its MCP URL,
   `http://fundus.localhost:3000/api/mcp-gateway/v1/mcp/<slug>`.
3. **An MCP client signs in and calls the tool.** The client gets `401`
   at the MCP URL, finds the platform as the authorization server through
   the Protected Resource Metadata, registers itself (RFC 7591) and sends
   the browser to sign in with PKCE; the owner signs in with the mailed code
   and approves the access, and the client exchanges the code for a token.
   It lists the tools and calls the granted one through the platform's gateway.
4. **The call is recorded.** The gateway writes the call's audit record, which the owner reads through the audit API
   (`GET G/audit-records`). A call changes nothing, so it is no event; the
   tenant's webhook gets only changes of state, such as
   `mcp-gateway.virtual_server.created`. A SIEM imports the calls as an
   export of the audit log ([SIEM export](../.docs/siem-export.md)).

```bash
pnpm test:smoke:compose     # a fresh bundle with stub target systems and a webhook receiver, then first-run.sh
```

`first-run.sh` runs once, on a fresh installation (it accepts the owner's
invitation of the first start), against any installation: the
header of the script lists its variables (`MCP_SERVER_URL`,
`OAUTH_SERVER_URL`, `WEBHOOK_URL`, `FUNDUS_PSQL`, …). It needs `curl`, `jq`,
`openssl` and `python3`. The smoke test's targets
([`serveTargets.ts`](../scripts/smoke-test/serveTargets.ts)) are an MCP
server that demands a client certificate and checks that it got the
tenant's, and an MCP server with its own OAuth authorization server, both
over HTTPS with the smoke test's authority, outside the bundle's networks;
the MCP gateway reaches them only through the way out.

## Tests and benchmark

The bundle's smoke test, [`scripts/smoke-test/compose.sh`](../scripts/smoke-test/compose.sh),
runs the first run above in CI; the chart's is
[`scripts/smoke-test/chart.sh`](../scripts/smoke-test/chart.sh). The benchmark of the call
path runs against this bundle too: [its README](../apps/service-mcp-gateway/bench/README.md).
