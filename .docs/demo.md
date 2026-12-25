# Local demo

The open-source bundle on your machine with demo data, so you can click
through every screen of the MCP Gateway. `pnpm demo:up` starts the
[bundle](../deploy/README.md) with stub MCP servers, a stub OAuth target and a
webhook receiver. On a fresh installation it then runs a seed that fills it
through the platform's and the gateway's APIs, as the people of the demo
would; nothing is written to a database directly. Everything runs on
`127.0.0.1`, and every name, company and record is invented.

## Before the first start

You need:

- Docker Engine 28 and Compose 2.20 or later (`pnpm demo:up` checks, as the
  [bundle](../deploy/README.md#start) explains). Check with
  `docker compose version`. An older Compose attaches each container to
  only some of its networks, and the platform then cannot reach its
  database.
- Docker Buildx 0.17 or later, to build the gateway's images
  (`docker buildx version`).
- `curl`, `jq`, `openssl` and Node.js 22.18 or later (the seed is
  TypeScript run by Node), plus `pnpm install` done in this repository:
  the seed and the stub servers import its packages.
- A read-only npm token of the organisation `fundusstack` in
  `NPM_READ_TOKEN`, or else the `registry.npmjs.org` token of `~/.npmrc`,
  to build the gateway's images: the `@fundusstack` packages are restricted
  on npm.
- `docker login ghcr.io` with a GitHub token that may read the
  `funduslabs` packages: the platform's images (`service-platform`,
  `service-gateway`, `app-platform`) are private on ghcr.io until the move
  to public registries ([bundle](../deploy/README.md#start)).

Docker Desktop ships a current Compose and Buildx. With colima or another
engine on macOS, install both with Homebrew (`brew install docker-compose
docker-buildx`) and tell the Docker CLI where they are, in
`~/.docker/config.json`:

```json
{ "cliPluginsExtraDirs": ["/opt/homebrew/lib/docker/cli-plugins"] }
```

## Start, stop, start over

```bash
pnpm demo:up       # build the gateway's images of this checkout (once), start, seed on the first run
pnpm demo:down     # stop; the data stays, pnpm demo:up resumes it
pnpm demo:reset    # delete everything (volumes, secrets, state) and start and seed again
```

After a restart of the computer, start Docker again (Docker Desktop, or
`colima start`) and run `pnpm demo:up`: the demo comes back as you left it.

The gateway's two images, `service-mcp-gateway` and `module-mcp-gateway`, are
tagged with the checkout's commit, so a new commit builds its own;
`pnpm demo:up --build` rebuilds them after an uncommitted change. To run
published images instead, set
`DEMO_GATEWAY_IMAGE=ghcr.io/funduslabs/service-mcp-gateway:<version>` and
`DEMO_MODULE_IMAGE=ghcr.io/funduslabs/module-mcp-gateway:<version>`
(`docker login ghcr.io` first). The platform's images are pulled from
ghcr.io either way, pinned by version and digest in
`deploy/compose.yaml`.

The demo runs as the Compose project `fundus-mcp-gateway-demo`, with one
platform, one gateway and one module replica. Its secrets are random and go to
`deploy/demo/.generated/` (not committed), next to the generated configuration
and the seed's state. It uses ports 3000, 8025, 4100, 4101 and 4202, and
the bundle's subnet, so stop another bundle or its smoke test first.
The seed takes about two minutes. `up.sh` asks the installation whether it
was seeded: a fresh one is seeded, a seeded one only started, and one
whose seed stopped half-way asks for `pnpm demo:reset`. The stubs keep their
changed tools and the OAuth target its clients and tokens on volumes, so
`pnpm demo:down` and `pnpm demo:up` keep the demo as it was; only the webhook receiver
starts empty.

| What             | Where                                                                   |
| ---------------- | ----------------------------------------------------------------------- |
| Console          | http://fundus.localhost:3000/mcp-gateway                                |
| Mailpit          | http://localhost:8025, with every sign-in code and invitation           |
| MCP URLs         | http://fundus.localhost:3000/api/mcp-gateway/v1/mcp/sales-assistant     |
|                  | http://fundus.localhost:3000/api/mcp-gateway/v1/mcp/service-desk        |
| Webhook receiver | http://127.0.0.1:4100/deliveries, every delivery since its last start   |
| OAuth target     | http://127.0.0.1:4202, the consent page of the stub Jira and Confluence |

## Sign in

There are no passwords: you sign in with a code sent by email, and every
email of the demo lands in Mailpit.

1. Open http://fundus.localhost:3000 and enter one of the email addresses
   below.
2. Open Mailpit at http://localhost:8025. The newest mail, "Your sign-in
   code", is addressed to that person.
3. Enter its 6-digit code on the sign-in page.

Nobody is asked for an authenticator app: the demo's tenant does not
require one. Where a tenant does, `pnpm demo:code <email>` prints the
current code of an authenticator the seed enrolled.

## Accounts

| Email                       | Who                                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `owner@example.com`         | Olivia Owner, the tenant's owner: every permission                                                                          |
| `sam.schneider@example.com` | Sam Schneider, role "Gateway administrator": registers servers, grants and stops tools, reads the audit log; cannot approve |
| `maria.keller@example.com`  | Maria Keller, sales, role "Gateway user", team Customer Support                                                             |
| `jonas.weber@example.com`   | Jonas Weber, support, role "Gateway user", team Customer Support                                                            |

Use a private window per person to be signed in as several at once.

## What the seed creates

- **Tenant** "Example", created by the platform's first start (`setup` of
  the bundle), with the MCP Gateway enabled, the roles "Gateway
  administrator" and "Gateway user", the team Customer Support, and a
  webhook subscription to `mcp-gateway.*` at the demo receiver.
- **Servers in every state:**
  - CRM, registered by Sam and approved by Olivia. Its tool
    `update_contact` later changed upstream and **waits for re-approval**,
    and `export_contacts` is stopped by an **active kill switch**.
  - Finance ledger, registered by Sam, **pending approval**.
  - HR directory, **blocked**, with a reason.
  - From the catalog templates, each pointed at a stub: ServiceNow, in
    **observe mode**; Microsoft 365; and Jira and Confluence (from the
    shipped Atlassian Rovo template), with OAuth per person. The opt-in
    ServiceNow and Microsoft 365 templates of `.docs/templates` are listed
    too.
- **Virtual servers** "Sales assistant" (`sales-assistant`) and "Service
  desk" (`service-desk`), with tool grants to Maria and to the team, some
  applied from the templates' recommended permissions.
- **Connections:** Olivia and Jonas connected demo accounts to the stub
  Jira and Confluence (Olivia's let the gateway discover its tools); Maria
  did not.
- **About 300 tool calls** through the MCP endpoint by Claude (Maria),
  Cursor (Jonas) and VS Code (Sam): allowed, denied (no grant, no
  connection, stopped, awaiting re-approval) and observed (would-be
  denials of ServiceNow). They all happened while the seed ran, so the
  overview shows them as one burst.
- **A pending re-identification:** Sam asks who kept calling the stopped
  export; it waits for a second person (Olivia) to decide.

## Tour

This tour is for you to follow by hand. The console's own guided tour is made
for the demos of the platform, and is off by default
([README of the module](../apps/module-mcp-gateway/README.md#guided-tour)).

Sign in as **Olivia** first (`owner@example.com`), then open
http://fundus.localhost:3000/mcp-gateway.

1. **Overview.** What needs a decision (the finance ledger, the changed
   `update_contact`, the re-identification), what is stopped (the kill
   switch, the blocked HR directory), the most frequent denials and the
   usage of the last hours.
2. **Servers.** All six servers with their status. Open the CRM: its tools,
   the stopped `export_contacts` and the changed `update_contact`. Open
   ServiceNow: observe mode and its would-be denials. **Register a server**
   shows the catalog templates; the demo ones have "demo stub" in their
   names.
3. **Approvals.** The finance ledger (a server with its discovered tools)
   and `update_contact` with the **diff** of its definition. Approve or
   reject them. Signed in as Sam, the Approvals entry is gone: his role
   cannot approve.
4. **Virtual servers.** "Sales assistant" and "Service desk", their tools
   and their MCP URLs.
5. **Access.** Grants by server and by person or team: Maria's CRM grants,
   the team's grants, and the check "may this person call this tool?".
6. **Kill switches.** The active stop of `export_contacts` with its reason.
   Release it, or stop a person.
7. **Audit.** The calls of the seed. Filter by decision `denied`, open one
   and read **why it was blocked** (no grant, no connection, stopped,
   awaiting approval); filter `observed` for observe mode. Export as OCSF.
   Calls appear under pseudonyms.
8. **Re-identifications.** Sam's pending request: as Olivia, approve it
   with a comment. Then sign in as Sam and **reveal** the person, once.
9. **Catalog** and **My connections**, as Maria
   (`maria.keller@example.com`). The catalog shows "Sales assistant" with
   each tool's state ("Ready", "No access", "Stopped", "Awaiting
   approval", "Connect your account"). **Connect your account** for Jira
   sends you to the stub's consent page (http://127.0.0.1:4202): enter any
   account name and allow. "My connections" then lists the connection;
   revoke it there.
10. **Organisation settings** (platform console, as Olivia): people, roles,
    the team, the products and the webhook subscription with its
    deliveries. The receiver shows what arrived:
    `curl -s http://127.0.0.1:4100/deliveries | jq '.[-1].body | fromjson'`.

### Connect a real MCP client

Use one of the MCP URLs, sign in as Maria or Jonas in the browser the
client opens, approve the access, and list and call the tools. Each
virtual server's page in the catalog shows the same set-up with copy
buttons.

```bash
# Claude Code
claude mcp add --transport http sales-assistant http://fundus.localhost:3000/api/mcp-gateway/v1/mcp/sales-assistant

# VS Code
code --add-mcp '{"name":"service-desk","type":"http","url":"http://fundus.localhost:3000/api/mcp-gateway/v1/mcp/service-desk"}'
```

Cursor, in `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "service-desk": { "url": "http://fundus.localhost:3000/api/mcp-gateway/v1/mcp/service-desk" }
  }
}
```

Ask, for example, "Find the account Blue Harbor Logistics in the CRM" as
Maria, or "Which Jira issues are open in SUP?" as Jonas. Claude Desktop
and claude.ai connect from Anthropic's side and cannot reach
`fundus.localhost`; use Claude Code for Claude.

## How it is built

- [`deploy/demo/compose.yaml`](../deploy/demo/compose.yaml) is added to the bundle's
  (`COMPOSE_FILE=compose.yaml:demo/compose.yaml` in `deploy/`).
  [`scripts/demo/up.sh`](../scripts/demo/up.sh) writes the
  configuration from `deploy/fundus.config.yaml` with plain HTTP
  upstreams, the demo templates, definition checks every 10 seconds and
  higher request limits, for the demo only, and the demo's authority with
  the OAuth target's certificate (`deploy/demo/.generated/tls`).
- CI starts and seeds the demo from empty volumes on every pull request, with
  the gateway's images it builds (`DEMO_GATEWAY_IMAGE`, `DEMO_MODULE_IMAGE`).
- [`scripts/demo/serveDemoStubs.ts`](../scripts/demo/serveDemoStubs.ts) serves five stub
  MCP servers ([`demoServers.ts`](../scripts/demo/demoServers.ts) has their
  tools). Port 4101 changes a server's tools, as a vendor would.
- [`scripts/demo/serveOAuthTarget.ts`](../scripts/demo/serveOAuthTarget.ts) is the stub Jira
  and Confluence with its authorization server, over HTTPS at
  `atlassian.stub.test` with a certificate of the demo's authority, which
  the platform's gateway trusts. Your browser reaches only its
  authorization endpoint, over plain HTTP at http://127.0.0.1:4202. It keeps
  its clients and tokens on a volume, so connections outlive a restart.
- The stubs and the OAuth target are a tenant's systems: the MCP gateway
  reaches them only through the way out of the platform's gateway, in the
  network `tenant`, as it reaches every MCP server.
- [`deploy/demo/templates/`](../deploy/demo/templates) hold the demo variants of the Atlassian,
  ServiceNow and Microsoft 365 templates.
- [`scripts/demo/seed.ts`](../scripts/demo/seed.ts) is the seed. It uses the
  installation client of the benchmark, with its MCP sign-in
  ([`tooling/mcp-gateway-installation`](../tooling/mcp-gateway-installation/README.md)).
  The stubs run from the checkout, mounted into their containers: the stub
  servers of the service's features
  ([`apps/service-mcp-gateway/test/support/stubs/servers/`](../apps/service-mcp-gateway/test/support/stubs/servers)),
  which need nothing but Node.
