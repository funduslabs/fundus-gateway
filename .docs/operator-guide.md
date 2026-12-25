# Operator guide

How to install, configure, run, upgrade and back up the open-source edition
of the Fundus MCP Gateway. It is written for the platform team that runs
it. Related guides:

- [SIEM export](./siem-export.md): the audit log in a SIEM.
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

| Part                   | Image                                    | What it does                                                                                                                                      |
| ---------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform               | `ghcr.io/funduslabs/service-platform`    | Sign-in, users, teams, roles, tokens, OAuth for MCP clients, authorisation (SpiceDB), webhooks                                                    |
| Platform's gateway     | `ghcr.io/funduslabs/service-gateway`     | The one entry point: every request of a client passes it; the way out of the platform's webhook deliveries                                        |
| Host page              | `ghcr.io/funduslabs/app-platform`        | The console shell (sign-in, administration), which the platform serves from a copy of this image's build                                          |
| Gateway                | `ghcr.io/funduslabs/service-mcp-gateway` | The gateway's API and the MCP proxy (`/api/mcp-gateway/v1/mcp/<virtual server>`); reached only through the platform                               |
| Gateway console        | `ghcr.io/funduslabs/module-mcp-gateway`  | The console module as static files, which the platform's gateway fetches over mutual TLS and serves below `/_modules/mcp-gateway/`                |
| PostgreSQL 18          |                                          | Database `fundus` (schemas `platform` and `mcp_gateway`), database `spicedb`, and the gateway's erasure journal in database `mcp_gateway_journal` |
| SpiceDB                | `authzed/spicedb`                        | Relationships and permission checks; the platform writes its schema, the gateway's fragment included                                              |
| Valkey (two instances) | `valkey/valkey`                          | The platform's realtime fan-out; the gateway's `Idempotency-Key` records (with a password)                                                        |
| SMTP mail service      | `ghcr.io/funduslabs/service-smtp-mail`   | The platform's mail service: takes every mail from the platform and sends it to your mail server; the compose bundle hands them to Mailpit        |

Every request, MCP clients included, goes to the platform's gateway. It
has the platform authenticate it and forwards `/api/mcp-gateway/…` to a gateway replica
with a short-lived JWT; the gateway's API and MCP endpoint accept nothing
else (only its health, version and manifest endpoints are open). The
gateway asks for permission checks and writes relationships through the
platform's API, never SpiceDB directly. Upstream MCP servers are reached by
the gateway only, over Streamable HTTP.

```
MCP client ──► platform (proxy, OAuth) ──► gateway replica ──► upstream MCP server
browser   ──►   │      ▲                      │      │
                │      └── authorisation API ─┘      │
                ▼                                     ▼
             SpiceDB, PostgreSQL (platform)     PostgreSQL (gateway schema, journal), Valkey
```

Architecture: [README](../README.md#architecture).

The compose bundle and the Helm chart run the platform 0.82.0, from its
published images pinned by version and digest: `service-platform` 0.82.0,
`service-gateway` 0.82.0, `app-platform` 0.30.0 and the SMTP mail service
`service-smtp-mail` 0.2.6 (the Helm chart through the platform chart
`fundus-platform` 0.82.0). `app-platform` 0.30.0 shares
`@fundusstack/module-sdk` 0.82.0 and `@fundusstack/ui` 3.10.0 with its
modules, the versions the console is built with.

## 2. Before you start

**Registry access.** Until the move to public registries,
the platform image and the Helm charts are private on GitHub, and the
`@fundusstack/*` npm packages are restricted on npm. You need:

- a classic GitHub personal access token with `read:packages` for the
  `funduslabs` organisation: `docker login ghcr.io -u <github-user>` (the
  token as password) pulls the platform's images `service-platform`,
  `service-gateway` and `app-platform`; `helm registry login ghcr.io`
  and an image pull secret for Kubernetes;
- `NPM_READ_TOKEN=<npm-token>`, a read-only token of the npm organisation
  `fundusstack`, lets the image build install the `@fundusstack/*` packages.

**The gateway's images are built from a checkout until their first release.**
`ghcr.io/funduslabs/service-mcp-gateway` and
`ghcr.io/funduslabs/module-mcp-gateway` are published by the release
workflow, each with a version of its own; until then the compose bundle
builds them from your checkout (`docker compose up --build`), and the Helm
chart needs them pushed to a registry your cluster can pull from. Once they
are published, set `FUNDUS_MCP_GATEWAY_IMAGE` and
`FUNDUS_MCP_GATEWAY_MODULE_IMAGE` (compose), or `image.tag` and
`module-mcp-gateway.image.tag` (Helm): no `NPM_READ_TOKEN` is needed then, but pulling it
still needs the GHCR login (and, on Kubernetes, the image pull secret)
while the images are private.

**Tools.**

| For         | Needs                                                                                                                                                                                                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compose     | Docker Engine 28 or later with **Compose 2.20 or later** (`docker compose version`), `openssl`, `curl`, `jq`; `python3` for `first-run.sh`. With an older Compose the second replica of a service joins only one of its networks, and the platform cannot reach the gateway ([Troubleshooting](#11-troubleshooting)). |
| Helm        | Kubernetes 1.29 or later, Helm 3.8 or later (or Helm 4)                                                                                                                                                                                                                                                               |
| Development | Node.js 24 and pnpm 10 ([README](../README.md#development))                                                                                                                                                                                                                                                           |

**Upstream MCP servers** must speak MCP over Streamable HTTP at an `https`
URL, in version `2026-07-28` or in one of the earlier versions `2025-11-25`,
`2025-06-18` and `2025-03-26`. The gateway asks every server in
`2026-07-28` first. A server that refuses with a `400` that is not an error
of `2026-07-28` gets an `initialize` handshake, and the gateway keeps
talking to it in its session, as the specification's backward
compatibility rules describe. Sessions are kept per tenant, server and
credential, and are opened again when the server forgets one. The
deprecated HTTP+SSE transport (`2024-11-05`) is not supported.
`http` URLs are refused unless `upstream.isHttpAllowed` is on (for tests).
stdio servers are not hosted by the gateway; run them behind an HTTP
bridge of your own if you need one.

## 3. Install with Docker Compose

The compose bundle in [`deploy/`](../deploy/README.md) runs everything on
one machine: a Caddy proxy in front of the platform's gateway
(`service-gateway`), two platform replicas with the host page of
`app-platform`, two gateway replicas and two of its console module,
PostgreSQL, SpiceDB, two Valkeys, the SMTP mail service and Mailpit, one tenant on
`http://fundus.localhost:3000`, created at the platform's first start, and
mutual TLS between the services with the bundle's own authority. It is meant for
evaluation and small installations; PostgreSQL, SpiceDB and Valkey run as
single instances without high availability.

```bash
git clone https://github.com/funduslabs/fundus-mcp-gateway.git
cd fundus-mcp-gateway/deploy
docker compose version                   # must be 2.20 or later
./generate-env.sh                        # writes .env, the master key files and the certificates of mutual TLS
docker login ghcr.io -u <github-user>    # password: the token; pulls the platform's images
export NPM_READ_TOKEN=<npm-token>        # read-only npm token of the organisation fundusstack; for the image build only, never stored in the image
docker compose up -d --build             # builds fundus-mcp-gateway:dev and module-mcp-gateway:dev, starts everything
./check-health.sh                        # waits until every replica is healthy and the gateway is registered
```

The first build takes a few minutes. `check-health.sh` ends with one line
per gateway replica (`Replica 1 serves {"name":"service-mcp-gateway",…}`);
anything else names the step that failed.

**Before you go further, change these in [`fundus.config.yaml`](../deploy/fundus.config.yaml):**

- `platform.setup`: the organisation and the owner's email address of the
  tenant the first start creates (default `Example`, `owner@example.com`);
  used only at the first start.
- `platform.mail.from`: the sender. Then
  `docker compose up -d --force-recreate platform mcp-gateway`.
- Your mail server, if mail should leave the machine: in
  [`smtp-mail.config.yaml`](../deploy/smtp-mail.config.yaml), or a mail
  service of your own ([Mail](../deploy/README.md#mail)). With Mailpit,
  sign-in codes are read at `http://localhost:8025`.

**One machine only.** The bundle publishes its port on `127.0.0.1`, over
plain HTTP (Caddy's automatic HTTPS is off), at
`http://fundus.localhost:3000`. That is enough to evaluate the gateway
with MCP clients on the same machine. For other machines, remote MCP
clients or a real host name, use the [Helm chart](#4-install-on-kubernetes-with-helm),
or put a reverse proxy that terminates TLS in front of the bundle on a
single server and set `FUNDUS_ADDRESS` and `FUNDUS_SCHEME=https` in `.env`
([Behind a reverse proxy](../deploy/README.md#behind-a-reverse-proxy)).

**Keep `.env` and `secrets/` safe.** They hold every password and key of
the installation, among them the master keys of the platform and the
gateway in `secrets/` (without the gateway's no token of a connection and no
pseudonym key can be read) and `MCP_GATEWAY_CONNECTION_ENCRYPTION_KEY`. `.env`
and the PostgreSQL volume belong together: the database roles get their
passwords from `.env` only when the volume is created. `certificates/`
holds the bundle's internal authority; `./generate-certificates.sh` renews
the certificates.

| Command                                                         | Effect                                                           |
| --------------------------------------------------------------- | ---------------------------------------------------------------- |
| `docker compose down`                                           | stops everything, keeps the data                                 |
| `docker compose down -v` and deleting `.env`                    | deletes everything; `./generate-env.sh` starts over              |
| `MCP_GATEWAY_REPLICAS=3` in `.env`, then `docker compose up -d` | three gateway replicas ([Several replicas](#7-several-replicas)) |
| `docker compose logs -f mcp-gateway`                            | the gateway's JSON logs                                          |

[`deploy/README.md`](../deploy/README.md) describes every service, network
and variable of the bundle.

## 4. Install on Kubernetes with Helm

The umbrella chart [`fundus-mcp-gateway`](../deploy/charts/fundus-mcp-gateway/README.md)
installs the whole installation in one release: the platform chart
`fundus-platform` 0.82.0 (with `service-platform`, `service-gateway`,
`app-platform` and the SMTP mail service `service-smtp-mail`), the gateway with the chart
[`service-mcp-gateway`](../deploy/charts/service-mcp-gateway/README.md) and
its console module with the chart `module-mcp-gateway`, two replicas of each
by default. Their READMEs are the reference for every value; the short path.
Before you install a released version, verify the signatures of its images
and charts
([Verify the signatures](../deploy/charts/fundus-mcp-gateway/README.md#verify-the-signatures)).

1. **Evaluation** (everything in the cluster, random secrets): follow
   [Evaluation](../deploy/charts/fundus-mcp-gateway/README.md#evaluation).
   From a checkout, `helm dependency build deploy/charts/fundus-mcp-gateway`
   and install the directory with `ci/evaluation-values.yaml`. Two things
   that file assumes:
   - **The gateway's images.** Until the first release, build them
     (`docker build --secret id=npm_read_token,env=NPM_READ_TOKEN -f apps/service-mcp-gateway/Dockerfile -t <your-registry>/service-mcp-gateway:<tag> .`,
     and the same with `apps/module-mcp-gateway/Dockerfile` for
     `module-mcp-gateway`), push them where the cluster can pull them (or
     `kind load docker-image`), and set `service-mcp-gateway.image.repository`
     and `.tag`, and `module-mcp-gateway.image.repository` and `.tag`; the charts' default
     tags are the unreleased versions.
   - **CI fixtures.** It allows plain HTTP for CI's stub servers and names
     kind's networks in `global.fundus.clusterNetworks`, leaving out the
     addresses of the fixtures in `scripts/smoke-test/fixtures.yaml`. Remove
     both `isHttpAllowed` in a copy of the file and set your cluster's networks.
   - **Valkey.** The gateway shares the platform's bundled Valkey as the ACL
     user `mcp-gateway`, limited to keys `mcp-gateway:*`
     ([Valkey](../deploy/charts/fundus-mcp-gateway/README.md#valkey)).
   - **cert-manager.** Mutual TLS, on by default, needs cert-manager.
     Clients reach the installation at the platform's gateway, the Service
     `<release>-service-gateway`.
2. **Production:** bring PostgreSQL (with the roles of
   [`deploy/postgres/init/`](../deploy/postgres/init)), Valkey (with the
   gateway's ACL user, [Valkey](../deploy/charts/fundus-mcp-gateway/README.md#valkey)),
   SpiceDB and a mail server ([Mail](../deploy/charts/fundus-mcp-gateway/README.md#mail)), create the platform's and the gateway's Secrets
   ([Secrets](../deploy/charts/fundus-mcp-gateway/README.md#secrets)), and
   install with your values
   ([Production](../deploy/charts/fundus-mcp-gateway/README.md#production),
   [`ci/production-values.yaml`](../deploy/charts/fundus-mcp-gateway/ci/production-values.yaml)).
3. Check: every pod ready, then the first run (below). `helm test <release>`
   checks that the platform's gateway is ready, and that the gateway's
   Service is ready and refuses a caller without a credential.

Three things trip up most installations:

- **Release name.** The defaults name the resources of a release called
  `fundus`; for another name set `origin`, `module`, the `secretRef`s, the
  internal subscriber and the `clientPodLabels` for yours (the chart
  refuses to render otherwise). The gateway's own addresses follow the
  release name.
- **Mutual TLS.** On by default (`service-mcp-gateway.tls.enabled`, which must match the
  platform's `global.fundus.mtls.enabled`): the gateway calls the platform
  at its internal address (`platform.internalUrl`,
  `https://<release>-service-platform:3000`) with its certificate, and the
  platform trusts the internal authority for its deliveries to the
  gateway (`NODE_EXTRA_CA_CERTS` in the defaults,
  [Mutual TLS](../deploy/charts/service-mcp-gateway/README.md#mutual-tls)).
- **Cluster networks.** `global.fundus.clusterNetworks` is required: the
  pod, service and node networks, which the way out of the platform's
  gateway never reaches with a tenant's webhook, MCP server or sign-in
  server. The MCP gateway calls those only through the way out
  (`wayOut.url`), and its NetworkPolicy lets it reach nothing else outside
  the cluster.

## 5. First run

From a fresh installation to the first protected tool call. Each step is
done in the browser; [`deploy/first-run.sh`](../deploy/first-run.sh) does
the same through the API and is what CI runs.

> Your MCP client must speak MCP `2026-07-28` (the version the gateway
> serves); `first-run.sh` contains a scripted client that does.

1. **The tenant exists.** The platform's first start created the tenant of
   `platform.setup` and invited its owner by mail; every product of
   `platform.products`, the MCP Gateway among them, is enabled for it.
   The gateway provisions itself for the tenant when the platform enables
   it, so the owner needs no manual step before registering servers.
2. **Accept the invitation (owner).** The owner opens the invitation link,
   which signs them in. If it did not arrive or has expired, send it again
   (compose: `docker compose exec platform node .output/commands/index.mjs send-owner-invitation`).
3. **Give permissions (owner).** The built-in `owner` role holds every
   permission. For everyone else create roles on the platform's **Roles**
   page with the gateway's permissions and assign them to people or teams
   (in SpiceDB they are `mcp_gateway_<name>`):

   | Permission                     | Allows                                                                                                                                                            |
   | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `mcp-gateway.use`              | connecting an MCP client and opening the gateway in the console (catalog, My connections)                                                                         |
   | `mcp-gateway.manage_servers`   | registering and changing servers and virtual servers; reading, granting and revoking tool permissions                                                             |
   | `mcp-gateway.approve_servers`  | approving or rejecting servers and changed tool definitions; blocking servers; switching observe mode                                                             |
   | `mcp-gateway.use_kill_switch`  | reading the kill switches; stopping and releasing a server, a tool or a person                                                                                    |
   | `mcp-gateway.read_audit`       | reading and exporting the pseudonymised audit log; the would-be-denial counts of observe mode                                                                     |
   | `mcp-gateway.reidentify_audit` | with `read_audit`: requesting or approving a re-identification; two different people are needed per case                                                          |
   | `mcp-gateway.connect_accounts` | with `use`: connecting one's own account at a server that each person signs in to (My connections)                                                                |
   | `mcp-gateway.manage_settings`  | reading and changing the gateway settings, such as the [second person for server approvals](#second-person-for-server-approvals); no other permission includes it |

   Give `manage_settings` to people who do **not** hold `approve_servers`:
   whoever holds both can switch the second person off, approve their own
   server and switch it on again. The `owner` role always holds both. The
   list of changes shows it.
   Give `read_audit`, `reidentify_audit`, `use_kill_switch` and tenant
   administration to different people where you can; the
   [data protection guide](./data-protection.md#6-who-can-see-what)
   explains why.

4. **Set the gateway up** at `<base URL>/mcp-gateway`:
   1. **Overview:** nothing to set up: the gateway provisioned itself for
      the tenant when the platform enabled it.
   2. **Servers → Register:** from a catalog template (Jira and
      Confluence; Microsoft 365 and ServiceNow are opt-in,
      [templates](../apps/service-mcp-gateway/README.md#configuration)) or
      with the MCP URL (or an address that another module of the platform
      offers), a tool prefix, an owner and the credential mode:
      none, a shared secret of the platform, chosen or created on the
      server's page, or OAuth per person. The gateway discovers the
      tools and pins each definition by its hash. With `approve_servers`
      the server is approved on registration when the discovery succeeded
      and the check of the definitions marked nothing, unless the organisation asks
      for a [second person](#second-person-for-server-approvals); otherwise it waits
      in **Approvals** ([suspicious definitions](#suspicious-definitions)). A server that needs a credential
      first (a shared secret not chosen yet, or OAuth per person,
      where the registering person connects their account) waits for it,
      and its page says which step is next. With OAuth per person the
      gateway registers itself at the provider. If the provider does not
      offer that, register a client there with the redirect URI the
      server's page shows (**Credentials → OAuth client**), and enter its
      client ID, issuer and secret there. **Changing or removing the
      client interrupts people's connections:** the gateway uses none of
      them until somebody connects again. If the client ID and the issuer
      stayed the same, all connections then work again; otherwise
      everyone connects again.
   3. **Virtual servers → New:** pick tools from approved servers. The
      virtual server's MCP URL is
      `<base URL>/api/mcp-gateway/v1/mcp/<slug>`. The virtual server's
      page estimates how many tokens its tool list takes in the AI
      model's context, names the tools with the longest descriptions and
      hints at an unusually large list, from 10,000 tokens.
   4. **Access** (`manage_servers`): grant tools to people, teams or
      service accounts. An approver can instead switch a server to observe
      mode to see who would be blocked before enforcing. See
      [Known limitations](#12-known-limitations) for the grant in this
      release.
5. **Connect the first client.** Give the MCP URL to a person with
   `mcp-gateway.use`; the [user guide](./user-guide.md) shows Claude,
   Cursor and VS Code. The client signs the person in through the
   browser; no token is copied by hand.
6. **Check the audit log.** Every tool call the gateway accepted for
   checking, allowed or refused, has an audit record, which you can export
   to a SIEM ([SIEM export](./siem-export.md)). A call is no event.
   The console's **Audit** page is still being built; read the records
   through the API, e.g. with an API token of a service account that holds
   `mcp-gateway.read_audit`:

   ```bash
   curl --fail -H "authorization: Bearer $TOKEN" \
     "http://fundus.localhost:3000/api/mcp-gateway/v1/audit-records" | jq '.data[].attributes | {startedAt, decision, reason, outcome}'
   ```

To script this, run `first-run.sh` once against a fresh installation; its
header lists its variables:

```bash
cd deploy
MCP_SERVER_URL=https://mcp.example.com/mcp \
  FUNDUS_PSQL="docker compose exec -T postgres psql -U postgres -d fundus" \
  ./first-run.sh
```

To watch the whole path without a server of your own, run it in a
throwaway bundle with a stub MCP server and a webhook receiver (the
bundle's smoke test; needs the bundle's port and subnet free):

```bash
pnpm test:smoke:compose
```

### Suspicious definitions

A tool description can hold an instruction that secretly steers the AI
(tool poisoning). The gateway checks every new or changed tool definition
before it is approved: its name, title and description and every text of
its schemas. The check compares them with fixed patterns in English and
German inside the gateway. It calls no other service and no AI model, and
there is nothing to configure.

| Reason                    | Marks                                                                            |
| ------------------------- | -------------------------------------------------------------------------------- |
| Invisible characters      | zero-width, direction, tag and control characters that the AI reads              |
| Disguised letters         | words that mix Latin and Cyrillic letters                                        |
| Overrides instructions    | "ignore all previous instructions" and similar                                   |
| Hides from the user       | "do not tell the user" and similar                                               |
| Imitates a system message | tags such as `<system>` or `<IMPORTANT>`, "System note:", hidden comments        |
| Steers beyond the tool    | what to do before an answer or before any other tool                             |
| Requests sensitive data   | credential files such as `~/.ssh` or `.env`, the system prompt, the conversation |

A finding decides nothing. The server or tool waits in **Approvals**, also
when the person who registered it may approve servers, and the request
shows the passage and the reason. Rejecting always needs a written reason;
with a finding, approving does too. The gateway refuses the approval
without one, in the console and over the API.

**The check does not replace reading the definitions.** It can mark a
harmless passage, and it does not find an instruction that is worded
differently or written in another language. Definitions approved before the
gateway had this check are checked when they change.

### Second person for server approvals

By default, people who may approve servers can approve their own. An
organisation that wants two people involved switches on **Settings → Nobody
approves their own server** (`mcp-gateway.manage_settings`). The rule is
the organisation's own and off by default.

- A server registered by someone who may approve servers is saved and waits
  in **Approvals** for someone else.
- Whoever registered a server or last changed its URL can neither approve
  nor reject it, nor any later change of its tools, also when the gateway's
  own check found the change or another person configured the credential.
- Requests that are open keep the rule they were opened with.
- Kill switches, blocking a server and observe mode work at once and alone.

At least two people need `approve_servers`: the servers and changes of a
single approver wait for good. The settings page warns about it; for the
check, whoever opens the page needs `platform.view_directory`. The page also
lists every change of the rule with who, when, the value before and after,
which holders of `read_audit` can read too. Each change is the event
`mcp-gateway.settings.changed` for your webhooks.

What the rule does not stop: a person who holds both `approve_servers` and
`manage_settings` can switch it off for a moment, and two accounts of the
same person, such as a service account they control, count as two. For a
server whose URL was changed before the upgrade and that waits for its
credential or connection since, the registering person counts as the
author.

## 6. Configuration reference

`fundus.config.yaml` is the installation's one configuration file. Every platform and gateway replica mounts it read-only at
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
platform's gateway forwards to it, and subscribed to the platform's events:

```yaml
platform:
  products:
    - slug: mcp-gateway
      origin: https://mcp-gateway:3000 # every gateway replica (a Service or DNS name); https with mutual TLS
      module:
        url: https://mcp-gateway-module:8080 # the console module: every replica of module-mcp-gateway, over mutual TLS
      secret: ${env:MCP_GATEWAY_PLATFORM_SECRET} # the same value as the gateway's platform.clientSecret
  internalSubscribers:
    - name: mcp-gateway # deleted and deactivated people, suspended and deleted tenants, the gateway disabled or its data deleted
      url: https://mcp-gateway:3000/api/mcp-gateway/v1/webhooks/platform
      eventTypes:
        - platform.user.*
        - platform.tenant.updated
        - platform.tenant.purge_due
        - platform.product.*
        - platform.secret.updated # the last four: a changed secret counts at once, not after a minute
        - platform.secret.deleted
        - platform.secret_binding.deleted
        - platform.secret_source.updated
      secret: ${env:MCP_GATEWAY_WEBHOOK_SECRET} # whsec_…; the same value as the gateway's platform.webhookSecret
```

### `products.mcp-gateway`

Required keys are in **bold**. The
[service README](../apps/service-mcp-gateway/README.md#configuration) shows
the whole section as one YAML example.

| Key                                                   | Default             | Meaning                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `logLevel`                                            | `info`              | `debug`, `info`, `warn` or `error`                                                                                                                                                                                                                                                                                                                |
| **`platform.baseUrl`**                                |                     | The tenant's public address (or the base domain's, whose subdomains are tenants); the gateway accepts JWTs of the issuer `<tenant origin>/` that the platform's gateway forwards                                                                                                                                                                  |
| `platform.internalUrl`                                | unset               | The platform's internal address, `https://<platform.internalAddress>`: every call to the platform goes there over mutual TLS with `http.tls` as client certificate. Needs `http.tls`                                                                                                                                                              |
| `platform.url`                                        | `baseUrl`           | Without `internalUrl`: where the gateway reaches the platform's JWKS and API, if not at `baseUrl`                                                                                                                                                                                                                                                 |
| `platform.demos.baseUrl`                              | unset               | The domain of the demos, `https://<platform.demos.baseDomain>` with its port, exactly when the platform has one: demos are tenants directly below it. Without it the gateway sends nothing to the platform for a demo, not even the confirmation of its deletion                                                                                  |
| **`platform.clientSecret`**                           |                     | The gateway's client credentials at the platform (reference); the same value as the registration's `secret`                                                                                                                                                                                                                                       |
| `platform.callerTokenCacheSize`                       | `10000`             | How many callers' exchanged JWTs the gateway keeps at once (one per tenant, principal, client, scope and receiver); beyond it the oldest caller exchanges again on its next request                                                                                                                                                               |
| `platform.webhookSecret`                              | unset               | Verifies the platform's event deliveries to `/api/mcp-gateway/v1/webhooks/platform` (`whsec_…`, reference); the same value as the internal subscriber's `secret`. Without it deleted people and deleted tenants are not handled                                                                                                                   |
| **`database.url`**                                    |                     | PostgreSQL URL of the application role (`mcp_gateway_app`: owns no table, no `BYPASSRLS`)                                                                                                                                                                                                                                                         |
| **`database.ownerUrl`**                               |                     | PostgreSQL URL of the migration role (`mcp_gateway_owner`: creates the schema `mcp_gateway`, owns its tables)                                                                                                                                                                                                                                     |
| `database.poolSize`                                   | `10`                | Connections of the application role per replica, besides those of `exportPoolSize` and two for the data keys                                                                                                                                                                                                                                      |
| `database.exportPoolSize`                             | `2`                 | Extra connections per replica for audit exports; each running export holds one                                                                                                                                                                                                                                                                    |
| `database.connectionTimeout`                          | `10s`               | _timer_. How long a request or a background round waits for a free connection; then it fails with `503` `database_unavailable`. Audit exports wait for as long as it takes                                                                                                                                                                        |
| **`valkey.url`**                                      |                     | `redis://[user:password@]host:port[/db]` or `rediss://…`, shared by every replica                                                                                                                                                                                                                                                                 |
| `http.shouldValidateResponses`                        | `false`             | Validate every response against its schema (tests only)                                                                                                                                                                                                                                                                                           |
| `http.trustedProxies`                                 | `[]`                | Proxies whose `X-Forwarded-For` the gateway trusts when it resolves a request's client address                                                                                                                                                                                                                                                    |
| `http.tls`                                            | unset (plain HTTP)  | Mutual TLS: `certificateFile`, `privateKeyFile`, `authorityFile` (the internal authority), `reloadInterval` (`1m`). HTTPS only, and `403` without a client certificate of the authority but the health checks and the platform's deliveries                                                                                                       |
| `durations.readinessTimeout`                          | `2s`                | How long one readiness check may take                                                                                                                                                                                                                                                                                                             |
| `durations.idempotencyRetention`                      | `24h`               | How long the answer to an `Idempotency-Key` is kept and replayed                                                                                                                                                                                                                                                                                  |
| `outbox.batchSize`                                    | `20`                | Events and relationship changes one replica delivers to the platform at once                                                                                                                                                                                                                                                                      |
| `outbox.maxAttempts`                                  | `10`                | Attempts before a message is kept as `dead` for inspection                                                                                                                                                                                                                                                                                        |
| `outbox.poll`, `.retry`, `.lease`                     | `1s`, `5s`, `1m`    | _timer_. Pause when nothing is due; first retry (doubled each time); how long a replica keeps a claimed message. A later relationship change of the organisation retries an older one at once                                                                                                                                                     |
| `outbox.retention`                                    | `7d`                | How long delivered messages are kept                                                                                                                                                                                                                                                                                                              |
| `definitionChecks.interval`                           | `5m`                | _timer_. Time between two checks of an approved or blocked server's tool definitions against their pinned hashes                                                                                                                                                                                                                                  |
| `definitionChecks.poll`, `.lease`                     | `10s`, `2m`         | _timer_. Pause when no check is due; how long a replica keeps a claimed check (above `upstream.discoveryTimeout`)                                                                                                                                                                                                                                 |
| `definitionChecks.batchSize`                          | `10`                | Checks one replica runs side by side                                                                                                                                                                                                                                                                                                              |
| **`wayOut.url`**                                      |                     | The way out of the platform's gateway, through which every call to an MCP server or its authorization server leaves: `https://<release>-service-gateway-way-out:3001` with mutual TLS (Compose: `https://gateway:3001`)                                                                                                                           |
| `upstream.isHttpAllowed`                              | `false`             | Allow `http` upstream URLs, and `http` authorization servers on loopback (tests only)                                                                                                                                                                                                                                                             |
| `upstream.timeout`, `.maxTimeout`                     | `60s`, `60s`        | _timer_. Default timeout per upstream request; the most a server may be given                                                                                                                                                                                                                                                                     |
| `upstream.discoveryTimeout`                           | `25s`               | _timer_. Tool discovery on registration or URL change; keep it a few seconds below the forward timeout of the platform's gateway                                                                                                                                                                                                                  |
| `upstream.responseSizeLimit`, `.maxResponseSizeLimit` | 10 MiB              | Default and largest size of one upstream answer, in bytes, decoded                                                                                                                                                                                                                                                                                |
| `mcp.requestBodyLimit`                                | `1048576`           | Bytes of one MCP request; `413` above                                                                                                                                                                                                                                                                                                             |
| `mcp.streamHeartbeat`                                 | `15s`               | _timer_. Keep-alive on a forwarded call's stream; below the idle timeout of the platform's gateway                                                                                                                                                                                                                                                |
| `templates.files`                                     | `[]`                | JSON files with your own catalog templates, next to the shipped ones                                                                                                                                                                                                                                                                              |
| **`audit.erasureJournal.url`, `.ownerUrl`**           |                     | The erasure journal: a PostgreSQL database of its own, never the gateway's, with an application and a migration role ([Backups](#9-backups-and-restore))                                                                                                                                                                                          |
| `audit.sweeper.poll`, `.grace`                        | `30s`, `2m`         | _timer_. Records left `in_flight` (a lost replica) are finalised as `unknown` after `upstream.maxTimeout` plus `grace`                                                                                                                                                                                                                            |
| `audit.sweeper.batchSize`                             | `50`                | Records one replica finalises per round                                                                                                                                                                                                                                                                                                           |
| `audit.reidentification.revealWindowHours`            | `24`                | 1 to 168: how long after approval the requester may reveal an identity, once                                                                                                                                                                                                                                                                      |
| `audit.reidentification.sweepInterval`                | `1m`                | _timer_. How often requests and approvals past their deadline are closed                                                                                                                                                                                                                                                                          |
| `audit.reidentification.restoredAt`                   | unset               | Set after restoring a backup, before the gateway serves again ([Backups](#9-backups-and-restore)); leave it set                                                                                                                                                                                                                                   |
| **`keyManagement`**                                   |                     | Master key of the data keys, which encrypt people's tokens and the pseudonym keys: `type: file` with `active` and the path of each key file (base64 of 32 bytes; also a mounted Kubernetes secret), or `type: transit` with `address`, `mount` (`transit`), `key`, `token` or `tokenFile`, `namespace` for OpenBao or HashiCorp Vault. Back it up |
| `durations.dataKeyCache`                              | `1m`                | How long a tenant's unwrapped data key stays in memory                                                                                                                                                                                                                                                                                            |
| `durations.secretBindingSweep`                        | `1h`                | _timer_. How often one replica ends bindings of platform secrets that no server needs any more                                                                                                                                                                                                                                                    |
| `durations.lifecycleSweep`                            | `1h`                | _timer_. How often the platform events handled more than 30 days ago are forgotten, with the messages a deleted organisation left in the outbox                                                                                                                                                                                                   |
| `connections.encryptionKeys`                          | unset               | Deprecated: the key ring that encrypted people's OAuth tokens before data keys. It only decrypts; every start moves its tokens to the tenant's data key. Remove it once no start logs `connections moved to data keys`                                                                                                                            |
| `connections.authorizationTtl`                        | `10m`               | _timer_. How long a person may take to sign in at the target system                                                                                                                                                                                                                                                                               |
| `telemetry.prometheus`                                | `127.0.0.1`, `9464` | `host` and `port` of `/metrics`, without authentication; `0.0.0.0` to scrape from outside the container. A taken port stops the start                                                                                                                                                                                                             |
| `telemetry.otlp`                                      | unset (off)         | `endpoint`, `headers` (secrets by reference), `exportInterval` (`10s`), `sampleRatio` (`1`): traces and metrics over OTLP/HTTP                                                                                                                                                                                                                    |

**One tenant or many.** There is no tenancy mode: the same configuration
serves one tenant or several, and the gateway accepts a JWT only from the
issuer of the tenant whose origin the request came through.

**Credentials of servers.** A shared credential is a secret of the platform,
managed under **Secrets** in the console. The gateway stores only its
reference, `secret://<folder>/<NAME>`. Whoever configures a server needs
the right `use` on the secret; the gateway then binds it to that server for
them, and ends the binding when the server gets another secret, a new URL or
is removed. The secret's page shows the server under "Used by", and the
platform refuses to delete a secret in use. The gateway resolves a secret as
itself, through `platform.internalUrl` over mutual TLS where that is set,
and keeps the value in memory only: for a minute, and for up to 15 minutes
while the platform or the secret's source does not answer. A replaced
secret counts at once in every replica when the platform delivers the
events about secrets to the gateway (`internalSubscribers` above), and
after a minute without them. A secret from a system of your own, such as a
vault, comes through a secret source of the platform. A secret that cannot
be read refuses the calls that need it with `-31004`
`credential_unavailable` and the next step; readiness does not depend on it.

**Providers and the way out.** The gateway has no list of _allowed_
upstream hosts: an administrator approves each server. It connects to no
MCP server or authorization server itself: every such call leaves through
the way out of the platform's gateway (`wayOut.url`), which refuses
loopback, the metadata addresses of cloud providers, the installation's own
`clusterNetworks` and the networks it blocks (`service-gateway.wayOut` of
the platform's chart), on the address it connects to, and presents the
tenant's client certificate to a server that asks for one. Private networks
stay reachable unless the way out blocks them.

**What the gateway encrypts itself.** The tokens of people's connections,
the secrets of OAuth clients it registered and the pseudonym keys are
encrypted with a data key of their tenant (envelope encryption), which the
master key of `keyManagement` encrypts. The Compose bundle and the chart
create a master key file at installation. To rotate the master key, add the
new key, restart, make it `active` and restart again; the replicas wrap
every data key with it when they start, and nothing is encrypted again
([service README](../apps/service-mcp-gateway/README.md#data-keys)).
Purging a tenant deletes its data keys, so nothing of it can be read from
any backup afterwards.

## 7. Several replicas

Both the platform and the gateway are stateless; run at least two replicas
of each.

- **Shared state.** PostgreSQL holds everything durable; the gateway's
  Valkey holds `Idempotency-Key` answers and, for 15 minutes, the events
  about secrets the replicas pass each other (never a value). Its outbox, definition checks and
  sweepers are claimed with leases, so any replica can serve any request
  and pick up any background work.
- **Starting together.** Each replica migrates at start under a PostgreSQL
  advisory lock: the first applies the migrations, the others wait, and
  each becomes ready (`/api/mcp-gateway/v1/health/ready`) once migrated.
- **Compose:** `MCP_GATEWAY_REPLICAS` and `PLATFORM_REPLICAS` in `.env`, or
  `MCP_GATEWAY_REPLICAS=3` in `.env` and `docker compose up -d`
  (`check-health.sh` expects the counts of `.env`, so prefer it to
  `--scale`). The platform reaches every
  replica at `http://mcp-gateway:3000`, which Docker's DNS answers with all
  of them; the proxy finds new platform replicas within 5 seconds.
- **Helm:** `service-mcp-gateway.replicaCount` (default 2, on different
  nodes, with a PodDisruptionBudget of one).
- **Sizing.** The target of 1.0 is under 20 ms p95 and 50 ms p99 added
  latency at 500 calls/s per gateway instance. The platform needs about
  5 ms CPU per checked call, and SpiceDB should have its own PostgreSQL at
  that load ([benchmark](../apps/service-mcp-gateway/bench/README.md)).

## 8. Upgrades and migrations

1. Read the release notes (`CHANGELOG.md` of `@fundusstack/service-mcp-gateway`)
   for configuration changes and the required platform version (the
   manifest's `requiredPlatformVersion`, `^0.82`: the platform 0.82.x).
   Since 0.81 it limits sign-in codes per client network, so check
   `gateway.http.trustedProxies` first: behind a proxy that is not listed
   there, all people count as one network.
2. **Back up** ([Backups](#9-backups-and-restore)).
3. Upgrade the platform first when the release needs a newer one, then the
   gateway:
   - Compose: set `FUNDUS_MCP_GATEWAY_IMAGE` and, for a new console,
     `FUNDUS_MCP_GATEWAY_MODULE_IMAGE` (or `git pull` for a build from the
     checkout); the module has no data and can be updated alone, then `docker compose pull` and
     `docker compose up -d --no-build` (`up -d --build` for a checkout);
   - Helm: `helm upgrade <release> … --version <new>`.
4. Migrations run by themselves when the first new replica starts, under
   the advisory lock. They are **forward only**: a rollback to an older
   image after a migration means restoring the backup.
   **Upgrading from a release before migration 0018** (relationships
   without wildcard subjects): the
   platform refused the relationships of every approval, server or tool
   kill switch and observe mode of the older releases, and migration 0018
   queues them again from the database. Stop the old replicas before the
   first new one starts (Compose: `docker compose up -d` replaces them;
   Helm: scale to 0, upgrade, scale back), so that no old replica writes a
   refused relationship after the migration. Afterwards the outbox drains
   by itself; a server or tool that still answers `404` to a grant is
   fixed by approving it again.
   **Upgrading from a release before migration 0019** (UUIDv7 ids): the
   gateway's resources now have UUIDv7 ids, and the prefixed ids of the
   older releases (`srv_…`) are not converted. Migration 0019 fails on a
   database that still holds them: install the new release on a new
   database (and a new SpiceDB), as the platform's move to UUIDv7 requires
   too.
   **Permissions named `mcp_gateway.<name>`** (releases before
   `mcp-gateway.<name>`): nobody loses a permission. The platform's
   migration 0016 rewrites the roles and the direct assignments stored
   under the earlier ids to `mcp-gateway.<name>`, and the SpiceDB names
   (`mcp_gateway_<name>`) do not change, so there is nothing to do.
   **Upgrading from a release before migration 0029** (no dynamic secrets):
   the credential mode for dynamic secrets of Vault is gone. Its servers
   keep their approval, tools and permissions, but have no credential: every
   call is refused with `-31004` `credential_unavailable`
   (`not_configured`) until somebody chooses a secret of the platform for
   them. Find these servers before the upgrade with `GET /v1/servers` and
   their `credentialMode`.
   **Upgrading from a release before migration 0030** (credentials as
   secrets of the platform): **credentials of servers have to be entered
   again.** The migration deletes the secrets the gateway stored (mode
   `stored_secret`), the references to a vault (`vault://…`) and the
   pre-registered OAuth clients whose secret was one of either. These
   servers keep their approval, tools and permissions, but every call that
   needs the credential is refused with `-31004` `credential_unavailable`
   until somebody opens the server in the console and chooses or creates a
   secret of the platform. An OAuth client is entered again on the
   server's page as well (**Credentials → OAuth client**).
   People's connections stay; one that has to be renewed before the client
   is entered again can end, and the person then connects again.
   Before the upgrade:
   - Upgrade the platform (step 3), and store the credentials as secrets of
     the platform, so that somebody only has to choose them afterwards. `GET
     /v1/servers` and `GET /v1/servers/{id}/credentials` show which servers
     are affected, never the values: have them at hand.
   - Remove `secretProvider` (and the older `secrets`) from
     `products.mcp-gateway`: the gateway does not start with it. Templates of
     your own with the credential mode `stored_secret` need
     `secret_reference`.
   - Add the four event types about secrets to the gateway's
     `internalSubscribers` ([Configuration](#6-configuration-reference)); the
     bundle and the chart have them.
5. `./check-health.sh` (compose) or the readiness of every pod.

The platform re-reads the gateway's manifest at start and every minute; a
new console version is served once every platform replica has read it.

## 9. Backups and restore

| What                                                  | Where                                                   | How                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------ |
| Database `fundus`                                     | platform and gateway data, audit records, pseudonym map | `pg_dump --format=custom`, or your PostgreSQL backups                    |
| Database `spicedb`                                    | relationships: grants, approvals, kill switches, roles  | back it up **at the same time** as `fundus`; the two must match          |
| Database `mcp_gateway_journal`                        | the erasure journal of people who were deleted          | backed up **separately**, never restored together with an older `fundus` |
| `.env` and `secrets/` (compose) or the Secrets (Helm) | passwords and keys                                      | a secret store; the master keys and the connection key are irreplaceable |
| `fundus.config.yaml`                                  | configuration                                           | version control                                                          |

The gateway's Valkey holds only idempotency answers and recent events about secrets, and needs no backup.

**Why the journal is apart.** When a person is deleted, their pseudonym
mapping is deleted and the journal remembers that it was. A restored
backup of `fundus` would bring the mapping back; the journal, which is
newer, keeps it unusable. So keep the journal for at least as long as your
longest backup of `fundus` is kept, and never roll it back to the time of
a `fundus` backup.

**Back up (compose).** `fundus` and `spicedb` must show the same moment:
the gateway writes a change and its relationship changes in one
transaction and delivers the relationships to SpiceDB right after, so two
dumps taken while the services run can disagree. Stop the platform and the
gateway for the paired dumps (or take one snapshot of the whole PostgreSQL
cluster, e.g. a storage snapshot or `pg_basebackup`), and dump the journal
apart:

```bash
cd deploy
docker compose stop mcp-gateway platform
docker compose exec -T postgres pg_dump -U postgres --format=custom fundus > fundus.dump
docker compose exec -T postgres pg_dump -U postgres --format=custom spicedb > spicedb.dump
docker compose up -d
docker compose exec -T postgres pg_dump -U postgres --format=custom mcp_gateway_journal > journal.dump   # often, kept apart
```

**Restore (compose).** In place, on the same cluster: the journal database
stays as it is, the newest state. (The `fundus` part below was tested on
the bundle.)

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
- **On a new cluster** (disaster recovery): the roles are cluster-wide and
  not part of a dump, so create them first (with the bundle, start
  `postgres` on an empty volume with the same `.env`, which runs
  `postgres/init/` and creates empty databases), then restore `fundus` and
  `spicedb` as above and the **newest** journal dump into
  `mcp_gateway_journal` (drop it and `pg_restore --create` it like the
  others). A cluster snapshot also rolls the journal back: restore the
  newest journal dump over it the same way.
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

  Take the time from the machine the gateway runs on, not from your own
  computer: the gateway stamps every request and approval with its clock, and
  the two may differ. With the bundle, while the gateway is still stopped:

  ```bash
  docker compose exec -T postgres date -u +%Y-%m-%dT%H:%M:%SZ
  ```

  On several machines, keep the clocks synchronised (NTP). If the recorded
  time is too early, requests made shortly before the backup can stay open;
  this matters when the backup is only seconds old. If it is too late,
  requests made after the restore are closed too, until that time has
  passed, and have to be made again. So when in doubt, record a time a minute
  later rather than earlier.

Then `docker compose up -d` and `./check-health.sh`. With Helm the same
applies to your PostgreSQL service; the setting is
`service-mcp-gateway.config.audit.reidentification.restoredAt`
in the chart's values.

**Retention of backups** bounds how long deleted data survives: a deleted
audit record or pseudonym mapping stays in every backup until that backup
expires. State your backup retention in your records of processing
([data protection guide](./data-protection.md#7-deletion)).

## 10. Health, logs and metrics

| Endpoint                               | On                      | Answers                                                                                                                                                                                                                                                                                       |
| -------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/mcp-gateway/v1/health/live`  | each replica, port 3000 | the JSON:API resource `health-checks` `live` with the status `pass` while the process runs                                                                                                                                                                                                    |
| `GET /api/mcp-gateway/v1/health/ready` | each replica, port 3000 | the resource `health-checks` `ready`, status `pass`, once migrated and connected: `postgres:connection`, `postgres:migrations`, `valkey:connection`, and `key-management:connection` with a transit server in `keyManagement`; `503` with one error `unavailable` per failing check otherwise |
| `GET /api/mcp-gateway/v1/version`      | each replica            | the resource `versions`: name, version and API versions                                                                                                                                                                                                                                       |
| `GET /.well-known/fundus-manifest`     | each replica            | the manifest the platform reads                                                                                                                                                                                                                                                               |
| `GET /metrics`                         | each replica, port 9464 | Prometheus metrics, no authentication; keep the port inside the network (`telemetry.prometheus`); a taken port stops the start                                                                                                                                                                |

These endpoints are reached at the replica directly (the images' health
check and Kubernetes probes use them), not through the platform. At the
base URL, the platform's gateway answers `/health/ready` once the platform
is ready; `service-platform` itself answers at `/api/platform/v1/health/ready`.

**Metrics** (OpenTelemetry names; Prometheus replaces dots with
underscores):

| Metric                                 | What                                                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `http.server.request.duration`         | every request of the gateway, by operation, method and status                                                  |
| `fundus.mcp-gateway.authz.duration`    | the permission check of `tools/list` and `tools/call` in SpiceDB, by method                                    |
| `fundus.mcp-gateway.upstream.duration` | requests to upstream MCP servers, by method and error                                                          |
| `db.client.connection.timeouts`        | transactions that got no database connection within `database.connectionTimeout`, by pool; alert when it grows |

No metric attribute holds an ID: which server was slow is in the trace of
the call. The two `fundus.mcp-gateway.*` histograms appear after the first
MCP request. With `telemetry.otlp` the same metrics and the traces go to
your collector: one span per request, per round of the definition checker
and the two sweepers, and per platform event the gateway handles.

**Logs** are JSON lines on stdout with `time`, `level`, `msg`,
`service.name`, `service.version` and, inside a request or a background
round, `traceId` and `spanId`. A request writes no entry because it was
handled or refused: method, route, status and duration are in its span
and in `http.server.request.duration`, and `traceresponse` is the only
correlation ID (no `X-Request-Id`). What is logged while a request is
handled (a failed upstream call, a server error) carries the caller's
`sub` and `tenantId`, and `act` for a client acting for them; a caught
error appears with its name, code and stack trace only, never its
message. `info` is for start, stop and state changes; set `logLevel:
debug` to see the details of single requests. Entries never carry a
pseudonym, but `sub` names the person, the platform's access log names
the person of every request, and an audit record keeps the call's
`traceId` (not shown by the API), so whoever reads the logs and the
database can link a call to a person: treat log and database access like
audit access ([data protection guide](./data-protection.md#5-what-remains-linkable)).

## 11. Troubleshooting

| Symptom                                                                                                                                                                                   | Cause and fix                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docker compose up` fails with `Pool overlaps with other one on this address space`                                                                                                       | Another Docker network uses one of `10.89.250.0/24` to `10.89.254.0/24`. Change the subnets in `compose.yaml` together with the fixed addresses, `trustedProxies` and `wayOut.clusterNetworks` ([Networks](../deploy/README.md#configuration)); or remove the other network           |
| `check-health.sh`: `… is in the networks … instead of …` or `The platform did not register the gateway as available`; platform log `a product manifest could not be used`, `fetch failed` | Compose older than 2.20 attached the second replica to only one network. Upgrade Compose (`docker compose version`), then `docker compose down` and `up -d`                                                                                                                           |
| Every console page of the gateway or every MCP request answers `503`                                                                                                                      | The gateway cannot reach the platform's JWKS at its internal address (`platform.internalUrl`, the certificates of `http.tls`); or the platform has not registered the gateway yet (wait a minute after start)                                                                         |
| The gateway answers `403` `forbidden` to every request                                                                                                                                    | It serves mutual TLS (`http.tls`) and the caller presented no client certificate of the internal authority: requests must come through the platform's gateway                                                                                                                         |
| The platform answers `404` for `/mcp-gateway` or `/api/mcp-gateway/…`                                                                                                                     | No tenant yet, or the MCP Gateway is not enabled for it (it is not in `platform.products`)                                                                                                                                                                                            |
| The tenant's address shows no sign-in page, but the API answers                                                                                                                           | The platform's gateway cannot reach `app-platform`, which serves the host page over mutual TLS (Compose: the service `app-platform` must be healthy and `certificates/app-platform` exist, run `./generate-certificates.sh`; Helm: the Deployment `app-platform` and its certificate) |
| A server registration fails with `server_url_refused`                                                                                                                                     | The URL is `http` (set `upstream.isHttpAllowed` only for tests), or the way out refused its address (`upstream_address_forbidden`): loopback, metadata, `clusterNetworks` or a blocked network of the platform's gateway                                                              |
| Requests fail with `503` `database_unavailable`, and `db.client.connection.timeouts` grows                                                                                                | Every database connection of the replica was busy for `database.connectionTimeout`: PostgreSQL is slow or a transaction holds a lock (look at `pg_stat_activity`), or `database.poolSize` is too small for the load                                                                   |
| Registrations, calls and connections fail with `503` `upstream_guard_unavailable` or `oauth_target_unavailable`, the gateway logs `way out unavailable`                                   | The gateway cannot reach the way out (`wayOut.url`, the certificates of `http.tls`), or the platform does not issue it a JWT for `gateway`                                                                                                                                            |
| A tool whose answer takes long fails with `upstream_timed_out` or ends early                                                                                                              | The way out's `durations.forwardTimeout` (until the headers, `30s`) or `forwardIdleTimeout` (a silent stream, `1m`) of the platform's gateway is shorter than `upstream.timeout`; raise them there                                                                                    |
| A call answers `-31004` `credential_unavailable`                                                                                                                                          | The gateway got no value for the server's secret; the message names the reason: `secret_not_bound` (deleted, or the binding ended: choose it again), `secret_source_unavailable`, or `not_configured` (no secret chosen, as after the upgrade to migration 0030)                      |
| A call answers `-31004` `connection_missing` with "cannot store yet"                                                                                                                      | `keyManagement` is not configured                                                                                                                                                                                                                                                     |
| The platform logs `database migrations failed; retrying` after a restore                                                                                                                  | The database was restored without its grants; restore with `pg_restore --create` ([Backups](#9-backups-and-restore))                                                                                                                                                                  |
| The gateway does not start: a configuration error                                                                                                                                         | The message names the key; for `${env:…}` check the container's environment                                                                                                                                                                                                           |

## 12. Known limitations

These hold for the current release. Prompts, resources, completion,
sampling and the retention of audit records come after the first release;
the rest is tracked for it:

- **The MCP endpoint serves tools only:** `server/discover`, `tools/list`
  and `tools/call`. Prompts, resources, completion and sampling are
  prepared for a later release and not served yet. `audit_records_expired` is declared in
  the contracts but never sent until retention ships.
- **Deleting a user erases them only with `platform.webhookSecret`** and the
  platform's `webhooks` registration above; **audit records are not yet
  deleted after a retention period**; see
  [Data and pseudonymisation](./data-protection.md#7-deletion).
- **The console's audit page** is being built; the audit API behind it
  works (`/v1/audit-records`, its export, `/v1/reidentifications`).
- **No published gateway image or chart yet** ([Before you start](#2-before-you-start)).
