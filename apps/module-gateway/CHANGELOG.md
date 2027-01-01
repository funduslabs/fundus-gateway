# @fundusstack/module-gateway

## 0.95.1

### Patch Changes

- @fundusstack/gateway-sdk@0.95.1

## 0.95.0

### Minor Changes

- 1473e46: The console module is built with the module SDK 0.92 and loads in the console of the platform 0.92.

### Patch Changes

- Updated dependencies [1473e46]
  - @fundusstack/gateway-sdk@0.95.0

## 0.94.0

### Minor Changes

- a5ab9e8: The console module is built with the module SDK 0.91 and loads in the console of the platform 0.91. The chip of a secret links to `/organization/secrets`, where that console shows secrets.

### Patch Changes

- Updated dependencies [a5ab9e8]
  - @fundusstack/gateway-sdk@0.94.0

## 0.93.0

### Minor Changes

- 6e84c58: The guided tour reports its start, its end, each step and that a tool was called from the browser as usage events, to a platform that has a receiver for them.

### Patch Changes

- @fundusstack/gateway-sdk@0.93.0

## 0.92.0

### Minor Changes

- 24e912c: The console module is built with the module SDK 0.90 and loads in the console of the platform 0.90.
- 706986c: The console marks its fixed texts for recordings of the screen and reports the steps of six flows as usage events, for a platform with a module that records or receives them. Names, ids and entered texts stay masked and are in no event. The registration of a server and its credentials are never recorded. Without such a module nothing changes.

### Patch Changes

- Updated dependencies [24e912c]
- Updated dependencies [d51ef3b]
  - @fundusstack/gateway-sdk@0.92.0

## 0.91.0

### Minor Changes

- 87ec501: The console module is built with the module SDK 0.89 and loads in the console of the platform 0.89.

### Patch Changes

- 99c3f07: A double click on "Block the server" no longer unblocks the server again. The same is fixed for observe mode and for the rule that nobody approves their own server. "Unblock" opens its dialog also while the servers are read again after the block.
- Updated dependencies [87ec501]
  - @fundusstack/gateway-sdk@0.91.0

## 0.90.0

### Patch Changes

- Updated dependencies [91a1e85]
- Updated dependencies [7af54c6]
  - @fundusstack/gateway-sdk@0.90.0

## 0.89.3

### Patch Changes

- @fundusstack/gateway-sdk@0.89.3

## 0.89.2

### Patch Changes

- f169c15: My connections warns, instead of reporting success, when the server that waited for the new connection did not list its tools with it, and names the gateway's reason (`discovery=<code>`).
- Updated dependencies [1fc556d]
  - @fundusstack/gateway-sdk@0.89.2

## 0.89.1

### Patch Changes

- d9e4088: A server with a configured issuer and no configured scopes asks for the scopes its Protected Resource Metadata names, if that metadata names the issuer (`@fundusstack/server-sdk` 0.88.1), so Slack's MCP server connects. The console sets, changes and clears a server's scopes in its OAuth client form; the operator guide explains them.
- @fundusstack/gateway-sdk@0.89.1

## 0.89.0

### Patch Changes

- Updated dependencies [5a032f7]
  - @fundusstack/gateway-sdk@0.89.0

## 0.88.0

### Minor Changes

- a2d6731: The console module is built with the module SDK 0.88 and loads in the console of the platform 0.88.

### Patch Changes

- Updated dependencies [a2d6731]
  - @fundusstack/gateway-sdk@0.88.1

## 0.87.1

### Patch Changes

- Updated dependencies [60961df]
  - @fundusstack/gateway-sdk@0.88.0

## 0.87.0

### Minor Changes

- 1d512b7: **Breaking.** The console module of the Fundus Gateway is now `module-gateway` (before: `module-mcp-gateway`): image, chart and the configuration section `moduleGateway`. Its pages are below `/gateway`. The chart value `networkPolicy.gatewayPodLabels` is now `networkPolicy.proxyPodLabels`. Needs the platform 0.87.

### Patch Changes

- Updated dependencies [1d512b7]
- Updated dependencies [1d512b7]
  - @fundusstack/gateway-contracts@0.87.0
  - @fundusstack/gateway-sdk@0.87.0

## 0.25.0

### Minor Changes

- 1f11077: Built with `@fundusstack/module-sdk` 0.86.0: needs the platform 0.86.0, whose console refuses a module built for 0.85.

### Patch Changes

- Updated dependencies [1f11077]
- Updated dependencies [1f11077]
  - @fundusstack/mcp-gateway-contracts@0.15.2
  - @fundusstack/mcp-gateway-sdk@0.22.0

## 0.24.0

### Minor Changes

- d005e04: Built with `@fundusstack/module-sdk` 0.85.0, which now contains the components of `@fundusstack/ui`: needs the platform 0.85.0, whose console refuses a module built for 0.82.

### Patch Changes

- Updated dependencies [d005e04]
- Updated dependencies [d005e04]
  - @fundusstack/mcp-gateway-contracts@0.15.1
  - @fundusstack/mcp-gateway-sdk@0.21.0

## 0.23.2

### Patch Changes

- ad5a2e7: On a phone the tables of the console keep columns with sentences wide enough to read, and long identifiers and URLs break instead of running beyond the screen. The reasons the gateway itself gives for an approval request are shown in the person's language, and while a name is read from the directory no id stands in its place.

## 0.23.1

### Patch Changes

- b2676e2: Every page of the console has space between its parts: filters, tables, messages, sections, forms and dialogs no longer touch each other. The filters of the audit log stand side by side, so the calls are in view sooner. The guided tour's last step no longer claims a call that was not made.
- 9e33e8e: The guided tour offers both ways to an own call again: it asked for a larger page of the catalog than the service answers. When the catalog cannot be read, the step says so, with a way to try again.

## 0.23.0

### Minor Changes

- a8934a9: Built with `@fundusstack/module-sdk` 0.82.0: needs the platform 0.82.0 (`app-platform` 0.30.0), whose console refuses a module built for 0.81.

## 0.22.0

### Minor Changes

- cf29c8d: The client filter of the audit log takes "Console", the client of calls made in the console itself.
- 4c4a1dd: "Talk to us" in place of a feature that is off in a demo tells the platform at which feature it was opened, if the installation wants to know.
- fde381c: Build the guided tour through the console, off by default: `tour.enabled` of the chart, or `directory: /srv-tour` in its configuration, serves the build that has it.
- 71727a4: Built with `@fundusstack/module-sdk` 0.81.0: needs the platform 0.81.0 (`app-platform` 0.29.0), whose console refuses a module built for 0.80.
- 5b3f5ae: Offer the guided tour to the platform (`platform.tours`) where it is switched on.

### Patch Changes

- Updated dependencies [cf29c8d]
- Updated dependencies [9a8eb2e]
- Updated dependencies [e6ea32f]
- Updated dependencies [da3156a]
- Updated dependencies [7f9b132]
  - @fundusstack/mcp-gateway-sdk@0.20.0
  - @fundusstack/mcp-gateway-contracts@0.15.0

## 0.21.0

### Minor Changes

- 2ed8e92: In a demo, the console explains that own MCP servers and own accounts are off, with the platform's link to ask about it, in place of the buttons, the forms and the page for a new server.
- 0d85d50: Built with `@fundusstack/module-sdk` 0.80.0: needs the platform 0.80.0 (`app-platform` 0.28.0), whose console refuses a module built for 0.79.

### Patch Changes

- Updated dependencies [db3a65d]
- Updated dependencies [7a91678]
  - @fundusstack/mcp-gateway-contracts@0.14.0
  - @fundusstack/mcp-gateway-sdk@0.19.1

## 0.20.0

### Minor Changes

- ca60172: Built with `@fundusstack/module-sdk` 0.79.1: needs the platform 0.79.1 (`app-platform` 0.27.8), whose console refuses a module built for 0.78; the console of 0.79.0 refuses this one.

## 0.19.0

### Minor Changes

- 66d5ca5: Built with `@fundusstack/module-sdk` 0.78.0: needs the platform 0.78 (`app-platform` 0.27.6), whose console refuses a module built for 0.77.

## 0.18.0

### Minor Changes

- bbcd04e: Built with `@fundusstack/module-sdk` 0.77.0 and `@fundusstack/ui` 3.7.1: needs the platform 0.77 (`app-platform` 0.27.5).

## 0.17.0

### Minor Changes

- c9eada6: The new page "Settings" switches the rule that nobody approves their own server, shows who changed it, and warns when only one person may approve servers. A server and its approval request tell their author that another approver decides. Needs a gateway that answers `/v1/settings` and the `author` of an approval request.

### Patch Changes

- Updated dependencies [b6d7bb1]
- Updated dependencies [a95ab7c]
  - @fundusstack/mcp-gateway-contracts@0.13.0
  - @fundusstack/mcp-gateway-sdk@0.19.0

## 0.16.0

### Minor Changes

- c74b711: An approval request marks the passages of its tool definitions that may be hidden instructions to the AI, with their place and the reason, and asks for a written reason to approve despite them. The page always says that the check does not find everything. More invisible characters are shown in the diff of a definition. Needs a gateway that answers the `findings` of an approval request.
- 6dbf949: The page of a virtual server shows the estimated size of its tool list in tokens, names the tools with the longest descriptions and hints at an unusually large list, from 10,000 tokens.

### Patch Changes

- Updated dependencies [4a24b9d]
  - @fundusstack/mcp-gateway-sdk@0.18.0

## 0.15.0

### Minor Changes

- 33609e7: A server that people reach with their own accounts has a form for the OAuth client an administrator registered at the provider by hand: it shows the redirect URI, sets, changes and removes the client, with its secret as a secret of the platform, and says what a change does to people's connections. A refused change of the credentials stays visible when somebody else changed them first.

## 0.14.0

### Minor Changes

- b0526c4: The MCP URL of a server registered by its details can be chosen from the addresses that another module of the platform offers. Without such a module the form stays as it is. A URL the gateway refuses as invalid is now reported at the field. Needs the platform 0.74, which shares `@fundusstack/module-sdk` 0.74.0 and `@fundusstack/ui` 3.7.0.

## 0.13.1

### Patch Changes

- 9275534: Built with `@fundusstack/module-sdk` 0.72.0, which the host page app-platform 0.26.1 shares. When choosing the credential of a server, folders that a secret source backs can be opened, and the value of a new secret keeps its line breaks.

## 0.13.0

### Minor Changes

- d908b5f: The credential of a server is chosen or created with the platform's `SecretField`, with a suggested name for the server. Needs a platform whose host shares the module SDK this console is built with.

### Patch Changes

- Updated dependencies [d908b5f]
  - @fundusstack/mcp-gateway-sdk@0.17.0

## 0.12.6

### Patch Changes

- d46bdf9: "Open My connections" on a server waiting for the registering person's account now opens My connections for that server, so they can connect it. A target system that refuses the gateway as a client (such as one that registers only known redirect URIs) now says that an administrator has to configure an OAuth client there, instead of that it was unreachable.

## 0.12.5

### Patch Changes

- 8aa90a0: Built with `@fundusstack/module-sdk` 0.67.0, which the host page app-platform 0.24.5 shares.

## 0.12.4

### Patch Changes

- 47ed7f8: Built with `@fundusstack/module-sdk` 0.65.0, which the host page app-platform 0.24.3 shares.
- Updated dependencies [872f100]
  - @fundusstack/mcp-gateway-sdk@0.16.2

## 0.12.3

### Patch Changes

- ea29030: Built with `@fundusstack/module-sdk` 0.62.0, which the host page app-platform 0.23.3 shares.

## 0.12.2

### Patch Changes

- 8aacfba: Built with `@fundusstack/module-sdk` 0.61.0 and `@fundusstack/ui` 3.2.1, which the host page app-platform 0.23.2 shares.

## 0.12.1

### Patch Changes

- 6cfe78b: A registration refused with `gateway_not_provisioned` no longer asks for an administrator: the gateway sets itself up a moment after it is enabled.
- Updated dependencies [6cfe78b]
- Updated dependencies [6cfe78b]
  - @fundusstack/mcp-gateway-contracts@0.12.0
  - @fundusstack/mcp-gateway-sdk@0.16.1

## 0.12.0

### Minor Changes

- 75ef9b8: The registration offers only the credential modes the installation serves: without a secret provider no secret reference. A secret reference is `vault://` only; `azkv://` is no longer accepted.

### Patch Changes

- Updated dependencies [75ef9b8]
  - @fundusstack/mcp-gateway-sdk@0.16.0

## 0.11.0

### Minor Changes

- 47ae0aa: The console no longer offers the credential mode for dynamic secrets of Vault.

### Patch Changes

- Updated dependencies [47ae0aa]
  - @fundusstack/mcp-gateway-sdk@0.15.0

## 0.10.0

### Minor Changes

- 07e2712: The console module is built with `@fundusstack/module-sdk` 0.57.0 and `@fundusstack/ui` 3.1.9, the versions of `app-platform` 0.16.6 (platform 0.57), and needs that platform.

## 0.9.3

### Patch Changes

- 821014f: The console builds with the SDK on `@fundusstack/api-client` 0.5; its documentation names the error type `IApiError`.
- Updated dependencies [821014f]
  - @fundusstack/mcp-gateway-sdk@0.14.0

## 0.9.2

### Patch Changes

- 979d7b2: The console builds with `@fundusstack/platform-sdk` 0.30, on `@fundusstack/core` 0.11.
- Updated dependencies [979d7b2]
  - @fundusstack/mcp-gateway-sdk@0.13.0

## 0.9.1

### Patch Changes

- Updated dependencies [af67204]
- Updated dependencies [577822b]
  - @fundusstack/mcp-gateway-contracts@0.11.1
  - @fundusstack/mcp-gateway-sdk@0.12.1

## 0.9.0

### Minor Changes

- 4bc8e66: Reads and writes the renamed boolean attributes of the gateway's API (`isObserved`, `isSecretStored`, `shouldIncludeSubteams`, `filter[isUsable]`, …); it needs a gateway with the renamed API.

### Patch Changes

- Updated dependencies [c6e4a1f]
- Updated dependencies [8053d0e]
  - @fundusstack/mcp-gateway-contracts@0.11.0
  - @fundusstack/mcp-gateway-sdk@0.12.0

## 0.8.7

### Patch Changes

- Updated dependencies [d9bd9dd]
  - @fundusstack/mcp-gateway-sdk@0.11.0

## 0.8.6

### Patch Changes

- Updated dependencies [d7a9ac2]
- Updated dependencies [0fbe7d9]
  - @fundusstack/mcp-gateway-contracts@0.10.0

## 0.8.5

### Patch Changes

- Updated dependencies [4df4d5e]
  - @fundusstack/mcp-gateway-sdk@0.10.1

## 0.8.4

### Patch Changes

- Updated dependencies [f976958]
  - @fundusstack/mcp-gateway-sdk@0.10.0

## 0.8.3

### Patch Changes

- Updated dependencies [1fcf911]
  - @fundusstack/mcp-gateway-contracts@0.9.0

## 0.8.2

### Patch Changes

- f2ed2b6: The console's dialogs with a form (grant access, apply a recommendation, stop, block or unblock a server, decide an approval or a re-identification) scroll their body and keep their buttons in view. On a short screen their sections overlapped and the confirm button could not be reached.

## 0.8.1

### Patch Changes

- Updated dependencies [8f08fc2]
  - @fundusstack/mcp-gateway-sdk@0.9.0

## 0.8.0

### Minor Changes

- 9aabf93: The console module ships as its own image, `module-mcp-gateway`. It serves the build as static files with
  `@fundusstack/static-server`, over mutual TLS with the internal authority when the section `moduleMcpGateway` names
  TLS files.
- b5a6d30: The gateway runs on the platform 0.36 (FUN-272): its manifest requires `^0.36`, and the Compose bundle and the Helm chart run `service-platform` 0.36.0, `service-gateway` 0.36.0 and `app-platform` 0.15.9 (chart `fundus-platform` 0.36.0), pinned by digest. The host page now comes from `app-platform`, which serves it over mutual TLS to the platform's gateway alone: Compose replaces the one-shot `host-page` with the service `app-platform` (its certificate from `./generate-certificates.sh`, run it again; the network `host`, 10.89.255.0/24), the platform's gateway gets `appPlatformUrl`, and the chart no longer sets `service-platform.hostPage`. `platform.http.behindGateway` is gone from the bundle's `fundus.config.yaml`. The console is built with `@fundusstack/module-sdk` 0.36.0 and `@fundusstack/ui` 3.1.5, which `app-platform` 0.15.9 shares.

### Patch Changes

- Updated dependencies [536b4b8]
  - @fundusstack/mcp-gateway-contracts@0.8.0
  - @fundusstack/mcp-gateway-sdk@0.8.1

## 0.7.2

### Patch Changes

- 95b60c2: The SDK returns results instead of throwing (FUN-261 part E), on `@fundusstack/api-client` 0.3. Every resource method returns an `IResult` of `@fundusstack/core` whose error is an `ApiError` (`code`, `detail`, `status`, `errors`, `retryAfter`); `list()` yields one result per item, and `collect(list())` gives them all or the error. `bearerToken` returns the transport as a result (`bad_request` for an empty token), and a token function that throws fails the request with `unauthenticated`. A refused tenant URL no longer throws when the client is created: every request of that client fails with `bad_request` (or `forbidden` for another origin than a module's page), and so does a request for another origin. The React hooks unwrap the results inside their query functions; `valueOrThrow` (from `@fundusstack/mcp-gateway-sdk/react`) does the same for your own `queryFn` and `mutationFn`, throwing an `Error` whose `cause` is the `ApiError`, and `apiErrorOf(query.error)` reads it back. A hook without a `McpGatewayClientProvider` fails its query with `internal` instead of throwing while it renders.

  The console reads refusals from the `ApiError`, with the same messages and field pointers. The gateway's client for upstream MCP servers reports failures as results with the same upstream codes, statuses and details; the MCP endpoint answers as before.

- Updated dependencies [95b60c2]
  - @fundusstack/mcp-gateway-sdk@0.8.0

## 0.7.1

### Patch Changes

- Updated dependencies [9085a12]
  - @fundusstack/mcp-gateway-sdk@0.7.1

## 0.7.0

### Minor Changes

- 253af57: The audit log tells MCP clients apart by a pseudonymous label (FUN-187). Every client of a tenant gets a stable label, `Client 1`, `Client 2`, …, in the order it first appeared (table `audit_client`; the migration numbers the clients of the records written so far). Audit records carry it as `client` in the list, the detail and the JSON export, the list and the export filter by it with `filter[client]`, and the OCSF export names it as `src_endpoint.name` (`none` without a client) instead of the constant `mcp-client`. The client's id and registered name stay hidden: the reveal of a re-identification answers the label with them (`meta.identity.clients[].client`). The SDK types and checks `client` and filters by it; the console shows the client in the table and the details and filters by its label.

### Patch Changes

- Updated dependencies [253af57]
  - @fundusstack/mcp-gateway-sdk@0.7.0

## 0.6.0

### Minor Changes

- 7e45fe3: The console is built against `@fundusstack/module-sdk` 0.23.0 and `@fundusstack/ui` 3.1.1, the versions the platform 0.23.0 (`app-platform` 0.13.0) shares with its modules, so the platform of the bundle and the chart loads its pages.

## 0.5.1

### Patch Changes

- Updated dependencies [3eb5698]
  - @fundusstack/mcp-gateway-sdk@0.6.2

## 0.5.0

### Minor Changes

- 3e096b2: The console is built against `@fundusstack/module-sdk` 0.15.0, the version `fundus-platform` 0.15.0 shares with its modules, so the platform of the bundle and the chart loads its pages.

### Patch Changes

- Updated dependencies [f4fb3e4]
- Updated dependencies [9cfc4b6]
- Updated dependencies [b813449]
  - @fundusstack/mcp-gateway-contracts@0.7.0
  - @fundusstack/mcp-gateway-sdk@0.6.1

## 0.4.2

### Patch Changes

- Updated dependencies [d5c826b]
  - @fundusstack/mcp-gateway-sdk@0.6.0

## 0.4.1

### Patch Changes

- Updated dependencies [cf8b6d3]
  - @fundusstack/mcp-gateway-sdk@0.5.1

## 0.4.0

### Minor Changes

- 9e8b19d: The console is built against `@fundusstack/module-sdk` 0.13.0, `@fundusstack/ui` 2.0.2 and `@fundusstack/platform-sdk` 0.11, the versions of platform 0.13, and needs a platform that shares them. Errors of the gateway's SDK are now `FundusError`s of `@fundusstack/core`.

### Patch Changes

- Updated dependencies [833435e]
- Updated dependencies [ad651cd]
  - @fundusstack/mcp-gateway-contracts@0.6.1
  - @fundusstack/mcp-gateway-sdk@0.5.0

## 0.3.0

### Minor Changes

- 068be0e: The console is a module of the new platform: its build exposes only `./module`, the module configuration of `@fundusstack/module-sdk` 0.9, instead of `./routes`. The configuration is enabled for holders of `mcp-gateway.use` and adds the pages below `/mcp-gateway` and one navigation item per area, each shown only with its permission; importing it loads one small file, and the build fails when it would load page code. Other modules add tabs to the page of a server through the extension point `mcp-gateway.server.tabs`. The console brings its own English and German texts and follows the user's language, uses `@fundusstack/ui` 2, and takes platform ids as UUIDs. It needs a platform that loads module configurations; on `fundus-platform` 0.2 its pages show as unavailable, so it no longer accepts the permission names `mcp_gateway.<name>` of that platform. It receives the gateway's server events by type with `useEvent`, one listener per type of `eventTypes`, since modules get no wildcards.

### Patch Changes

- Updated dependencies [068be0e]
- Updated dependencies [e91e5bd]
- Updated dependencies [068be0e]
- Updated dependencies [e91e5bd]
  - @fundusstack/mcp-gateway-contracts@0.6.0
  - @fundusstack/mcp-gateway-sdk@0.4.1

## 0.2.0

### Minor Changes

- c53774f: The console registers servers with the credential mode "A secret stored in the gateway" and stores their secret in the Credentials tab, in a password field that is never filled again; it shows only whether a secret is stored.

### Patch Changes

- 2734258: The console keeps refetching on the gateway's events from fundus-platform 0.2, which forwards them under their earlier types (`mcp_gateway.*`), now that the contracts no longer export `eventPrefix`.
- Updated dependencies [2734258]
- Updated dependencies [2734258]
- Updated dependencies [c53774f]
- Updated dependencies [765c689]
  - @fundusstack/mcp-gateway-contracts@0.5.0
  - @fundusstack/mcp-gateway-sdk@0.4.0

## 0.1.3

### Patch Changes

- e6c3ada: The console checks the permissions by their current names, `mcp-gateway.<name>`, and still accepts `mcp_gateway.<name>` from `fundus-platform` 0.2.
- Updated dependencies [e6c3ada]
- Updated dependencies [e6c3ada]
  - @fundusstack/mcp-gateway-contracts@0.4.0
  - @fundusstack/mcp-gateway-sdk@0.3.2

## 0.1.2

### Patch Changes

- Updated dependencies [df981ea]
  - @fundusstack/mcp-gateway-sdk@0.3.1

## 0.1.1

### Patch Changes

- Updated dependencies [05c0fc8]
- Updated dependencies [3fb5000]
- Updated dependencies [eee6740]
- Updated dependencies [f5f6c87]
- Updated dependencies [201736d]
  - @fundusstack/mcp-gateway-sdk@0.3.0
  - @fundusstack/mcp-gateway-contracts@0.3.0

## 0.1.0

### Minor Changes

- d309870: "My connections": `GET /v1/connections` lists the caller's own connections to target systems with their server, `status` (`active`, or `broken` when the person has to connect again), when they connected and when the gateway last sent the token (`lastUsedAt`, new column `connections_connection.last_used_at`), never a token. `DELETE /v1/connections/{id}` revokes one: the grant is revoked at the target where it offers revocation (RFC 7009), the encrypted tokens are deleted also when the target does not answer, and `mcp_gateway.connection_revoked` names the person by pseudonym; the next call is refused with the link to connect again. Another person's connection is `404`. The console's "My connections" page lists the connections, revokes them after a confirmation and connects a broken one again.

### Patch Changes

- Updated dependencies [cd343cf]
- Updated dependencies [9de2807]
- Updated dependencies [300a7bf]
- Updated dependencies [701676d]
- Updated dependencies [016b1fb]
- Updated dependencies [622f521]
- Updated dependencies [e2e5cad]
- Updated dependencies [df4d3f4]
- Updated dependencies [de23250]
- Updated dependencies [73bda30]
- Updated dependencies [d7f5165]
- Updated dependencies [7d5b7bb]
- Updated dependencies [ad9e035]
- Updated dependencies [a3d8b59]
- Updated dependencies [695263e]
- Updated dependencies [8deabe7]
- Updated dependencies [13d61c5]
- Updated dependencies [2c6f6ca]
- Updated dependencies [d214625]
- Updated dependencies [2772dda]
- Updated dependencies [cf033ef]
- Updated dependencies [360ab58]
- Updated dependencies [73bda30]
- Updated dependencies [ffafefb]
- Updated dependencies [eedfc9d]
- Updated dependencies [13d61c5]
- Updated dependencies [d309870]
- Updated dependencies [86cd8f2]
- Updated dependencies [489e6d5]
- Updated dependencies [72d2386]
- Updated dependencies [7d5b7bb]
- Updated dependencies [1d25e05]
- Updated dependencies [5d1bb01]
- Updated dependencies [494b52d]
- Updated dependencies [491fc8c]
- Updated dependencies [2169331]
- Updated dependencies [8eba0a3]
- Updated dependencies [275fdc5]
- Updated dependencies [ad9e035]
- Updated dependencies [fd30509]
- Updated dependencies [37112e3]
- Updated dependencies [f6e6651]
- Updated dependencies [b88ce3c]
  - @funduslabs/mcp-gateway-contracts@0.2.0
  - @funduslabs/mcp-gateway-sdk@0.2.0
