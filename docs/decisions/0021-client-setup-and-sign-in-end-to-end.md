# 0021: Client setup of a virtual server and the end-to-end sign-in

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0014](./0014-catalog-api.md) §1,
  [ADR 0015](./0015-mcp-endpoint.md) §3.6,
  [ADR 0007](./0007-gateway-image-and-open-source-bundle.md),
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §7,
  [G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md)
- Amends: [ADR 0014](./0014-catalog-api.md) §1 (the gateway now answers
  with an absolute MCP URL, in the client setup)

## Context

Business users connect Claude, Cursor or VS Code to a virtual server in
one click (README, "Sign-in for MCP clients"; FUN-88). A client needs the
MCP URL and, where it has one, a configuration file, a command or an
install link. The client then discovers the platform's authorization
server through the `401` of that URL and Protected Resource Metadata,
registers itself and signs the person in; the platform does all of that
(FUN-35, FUN-67), and the gateway only receives the product JWT.

Open were: where the setup lives and who may read it, how the gateway
learns the tenant origin (ADR 0014 §1 returns a relative path because the
product JWT does not name the host), which client formats to produce, and
how to prove the whole flow against the real platform rather than the fake
platform of the features.

## Decision

1. **An operation of the catalog.** `GET /v1/catalog/virtual-servers/{id}/client-setup`
   (`getClientSetup`, tag `catalog`, type `client-setups`, the virtual
   server's id). It is readable exactly where the catalog shows the virtual
   server (ADR 0014 §2) to every holder of `mcp_gateway.use`, so a person
   can connect first and ask for access after; anything else is `404`. It
   asks SpiceDB nothing, changes nothing and emits no event. The SDK has
   `catalog.clientSetup(id)` and `useClientSetup(id)`.
2. **The MCP URL is absolute**, `/api/mcp-gateway/mcp/{slug}` at the
   origin the platform names as the tenant's OAuth issuer and resource
   (`tenantIssuerOf` of service-platform), so the URL a client starts from
   is the resource it gets a token for (`tenantOriginOf`): in `single`
   mode the origin of `platform.baseUrl`, whatever scheme a
   TLS-terminating ingress leaves the platform with; in `multi` mode the
   origin the platform proxy forwards (`X-Forwarded-Proto`,
   `X-Forwarded-Host`), which it builds from the URL it served, as its
   issuer does. The `Origin` check of ADR 0015 §3.6 reads the forwarded
   origin with the same parser (`forwardedOriginOf`), which accepts only
   one `http` or `https` origin (no list, path or user info). Deep links
   and commands need the full URL, so the relative `mcpPath` of ADR 0014
   stays for the catalog and the setup carries `mcpUrl`. Without a
   forwarded origin in `multi` mode the gateway was reached around the
   proxy, and the operation fails as a server error. The SDK rebuilds the
   clients from the slug and `mcpUrl` and refuses a setup that differs, or
   whose `mcpUrl` is not at the origin it called.
3. **The clients.** Each entry has `configPath`, `config`, `command` and
   `installUrl` (`null` where the client has none); the virtual server's
   slug names the server in every client:
   - `claude`: Claude Code, `.mcp.json` with `{ type: "http", url }` and
     `claude mcp add --transport http <slug> <url>`. Claude Desktop and
     claude.ai add the URL as a custom connector and have no install link.
   - `cursor`: `~/.cursor/mcp.json` with `{ url }` and
     `cursor://anysphere.cursor-deeplink/mcp/install?name=<slug>&config=<Base64 of { url }>`.
   - `vscode`: `.vscode/mcp.json` (`servers`), `code --add-mcp '<json>'`
     and `vscode:mcp/install?<URL-encoded { name, type, url }>`.
   - `generic`: an `mcpServers` entry with `{ type: "http", url }`.
4. **No secret.** The setup holds only the URL and names. Clients
   discover authorization (`401`, RFC 9728 metadata), register (RFC 7591),
   and sign in with PKCE at the platform; the token is the platform's and
   bound to the product (G-0012 §7.6).
5. **The end-to-end sign-in runs against the bundle.** `deploy/e2e`
   (workspace package `@funduslabs/mcp-gateway-e2e`, private) is a Cucumber
   suite with a scripted OAuth client against the real `fundus-platform`
   image and the gateway image of the checkout, started by `e2e/run.sh`
   with `e2e/compose.yaml`: the stub MCP server of
   `@funduslabs/mcp-gateway-upstream/testing` in a network of its own with
   the gateway, and the bundle's configuration with `upstream.allowHttp`.
   It runs the first run of the bundle (operator with authenticator app,
   tenant, invitation, license, provisioning, server, virtual server) once,
   then: client setup → `401` → resource and authorization server metadata
   → registration → authorize without a session → sign-in with the mail
   code → consent → code with `state` and `iss` → token for the MCP URL,
   refused by the platform's own API → `tools/list` through the proxy; a
   second client with the console session needs no sign-in, and the first
   client again needs neither sign-in nor consent; revoking the
   application in the platform turns the token into a `401` with a new
   challenge and refuses the refresh token. CI runs it in the `bundle` job
   on the image it built.
6. **One scenario is pending.** Listing the granted tool needs the server's
   relationships in SpiceDB. Approving a server writes
   `mcp_gateway/server#approved@user:*` and `@service_account:*`
   (ADR 0009), which the platform's relationship API refuses (its subject
   pattern has no wildcard), while the fake platform of `@funduslabs/testing`
   accepts it. The scenario is tagged `@pending` (profile `pending`) until
   the platform accepts wildcard subjects; the other scenarios check that
   `tools/list` answers through the proxy with the token.
   _Resolved on 2026-12-03:_ the gateway writes no wildcard subjects (ADR
   0001 as amended), the fake platform refuses them as the platform does,
   and the scenario runs in CI like the others.

## Consequences

- The console's "Connect" (FUN-95) renders the setup without building URLs
  itself, and the same response serves an API client or a script.
- The client formats follow the clients; when one changes its format or
  link scheme, only `clientSetupResourceOf` and its feature change.
- The suite needs Docker and runs the bundle from empty volumes (a project
  of its own, `fundus-mcp-gateway-e2e`), so it is not part of `pnpm check`.
- The pending scenario named a defect between the gateway and the
  platform that the features could not see; it was fixed by a gateway
  relation without wildcards (ADR 0001, amended on 2026-12-03).
- Manual checks with the current Claude, Cursor and VS Code apps are not
  automated and still open; their date, versions and outcome go to FUN-88.
  Whether a client connects also depends on its support of MCP 2026-07-28
  (ADR 0015).

## Alternatives considered

- **A relative URL only, as in the catalog:** deep links and commands
  would be built by every consumer, and a script calling the API has no
  page origin to resolve against.
- **The tenant host from configuration:** the gateway serves every tenant
  of an installation, and the forwarded origin is exactly the URL the
  client used.
- **A per-client endpoint or a client parameter:** more operations for the
  same few strings; one document lets the console show every client.
- **The end-to-end flow as features of the service:** they run against
  the fake platform, which is what hid the wildcard defect.
