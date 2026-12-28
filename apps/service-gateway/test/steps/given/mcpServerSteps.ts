import { strictEqual } from "node:assert/strict";
import { Given } from "@cucumber/cucumber";
import type { StubAnswer } from "../../support/stubs/servers/interfaces/StubAnswer.ts";
import { interpolate, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { callThroughProxy, sendThroughProxy } from "../../support/http/callThroughProxy.ts";
import { sendToGateway } from "../../support/http/sendToGateway.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";
import { setMcpServerTools } from "../../support/setMcpServerTools.ts";
import { startMcpServer } from "../../support/startMcpServer.ts";
import { stubToolsOf } from "../../support/stubToolsOf.ts";

Given(
  "an MCP server {string} with the tools {string}",
  async function (this: GatewayWorld, name: string, tools: string) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools) });
  },
);

Given(
  "an MCP server {string} speaking MCP {string} with the tools {string}",
  async function (this: GatewayWorld, name: string, protocolVersion: string, tools: string) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools), legacy: { protocolVersion } });
  },
);

Given(
  "an MCP server {string} speaking MCP {string} that refuses MCP 2026-07-28 with {int} -32022, with the tools {string}",
  async function (this: GatewayWorld, name: string, protocolVersion: string, status: number, tools: string) {
    await startMcpServer(this, name, {
      tools: stubToolsOf(tools),
      legacy: { protocolVersion, refusesModernWith: status },
    });
  },
);

Given(
  "an MCP server {string} speaking MCP {string} without sessions with the tools {string}",
  async function (this: GatewayWorld, name: string, protocolVersion: string, tools: string) {
    await startMcpServer(this, name, {
      tools: stubToolsOf(tools),
      legacy: { protocolVersion, sessions: false },
    });
  },
);

Given(
  "an MCP server {string} speaking MCP {string} that takes {int} ms to initialize, with the tools {string}",
  async function (
    this: GatewayWorld,
    name: string,
    protocolVersion: string,
    initializeDelayMs: number,
    tools: string,
  ) {
    await startMcpServer(this, name, {
      tools: stubToolsOf(tools),
      legacy: { protocolVersion, initializeDelayMs },
    });
  },
);

Given(
  "the MCP server {string} now speaks MCP {string}",
  async function (this: GatewayWorld, name: string, protocolVersion: string) {
    // The stub speaks MCP 2026-07-28 unless it is told a legacy version.
    await requireMcpServer(this, name).setLegacy(
      protocolVersion === "2026-07-28" ? undefined : { protocolVersion },
    );
  },
);

Given("the MCP server {string} forgot its sessions", async function (this: GatewayWorld, name: string) {
  await requireMcpServer(this, name).endSessions();
});

Given(
  "the MCP server {string} redirects the next {int} request(s) with {int} to {string}",
  async function (this: GatewayWorld, name: string, count: number, status: number, location: string) {
    await requireMcpServer(this, name).redirect({
      status,
      location: interpolate(location, this.values),
      count,
    });
  },
);

Given(
  "an MCP server {string} that lists {int} tool(s) per page of the tools {string}",
  async function (this: GatewayWorld, name: string, pageSize: number, tools: string) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools), pageSize });
  },
);

Given(
  "an MCP server {string} that lists {int} tool(s) per page of the tools {string} each described in {int} bytes",
  async function (this: GatewayWorld, name: string, pageSize: number, tools: string, bytes: number) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools, "x".repeat(bytes)), pageSize });
  },
);

Given(
  "an MCP server {string} that lists {int} tools on as many pages",
  async function (this: GatewayWorld, name: string, count: number) {
    const names = Array.from({ length: count }, (_, index) => `tool_${index + 1}`);
    await startMcpServer(this, name, { tools: stubToolsOf(names.join(",")), pageSize: 1 });
  },
);

Given(
  "an MCP server {string} with the tools {string} described as {string}",
  async function (this: GatewayWorld, name: string, tools: string, description: string) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools, description) });
  },
);

Given(
  "an MCP server {string} with the tools {string} each described in {int} bytes",
  async function (this: GatewayWorld, name: string, tools: string, bytes: number) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools, "x".repeat(bytes)) });
  },
);

Given(
  "an MCP server {string} that answers its tool list after {int} ms with the tools {string}",
  async function (this: GatewayWorld, name: string, delayMs: number, tools: string) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools), listDelayMs: delayMs });
  },
);

Given(
  "an MCP server {string} with the tool:",
  async function (this: GatewayWorld, name: string, definition: string) {
    await startMcpServer(this, name, {
      tools: [{ definition: JSON.parse(definition) as { name: string } }],
    });
  },
);

Given(
  "an MCP server {string} that wants a token and has the tools {string}",
  async function (this: GatewayWorld, name: string, tools: string) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools), requiredToken: `token-of-${name}` });
  },
);

Given(
  "an MCP server {string} that refuses to list its tools",
  async function (this: GatewayWorld, name: string) {
    await startMcpServer(this, name, { listError: { code: -32603, message: "Internal error" } });
  },
);

Given(
  "the MCP server {string} now lists the tools {string}",
  async function (this: GatewayWorld, name: string, tools: string) {
    await setMcpServerTools(this, name, stubToolsOf(tools));
  },
);

Given(
  "the MCP server {string} now lists the tools {string} and the tool:",
  async function (this: GatewayWorld, name: string, tools: string, definition: string) {
    await setMcpServerTools(this, name, [
      ...stubToolsOf(tools),
      { definition: JSON.parse(definition) as { name: string } },
    ]);
  },
);

Given(
  "the MCP server {string} answers a call of {string} with:",
  async function (this: GatewayWorld, name: string, tool: string, answer: string) {
    const tools = this.mcpServerTools.get(name) ?? [];
    if (!tools.some((entry) => entry.definition.name === tool)) {
      throw new Error(`The MCP server "${name}" has no tool "${tool}".`);
    }
    await setMcpServerTools(
      this,
      name,
      tools.map((entry) =>
        entry.definition.name === tool ? { ...entry, answer: JSON.parse(answer) as StubAnswer } : entry,
      ),
    );
  },
);

Given(
  "{string} registered the MCP server {string} as {string}",
  async function (this: GatewayWorld, principal: string, server: string, valueName: string) {
    const owner = requirePrincipal(this, principal);
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: "/v1/servers",
      body: JSON.stringify({
        data: {
          type: "servers",
          attributes: {
            name: `The ${server} server`,
            url: requireMcpServer(this, server).url,
            prefix: server,
            owner: { type: "user", id: owner.id },
            credentialMode: "none",
          },
        },
      }),
    });
    const { response } = requireLastExchange(this);
    strictEqual(response.status, 201, `Registering ${server} answered ${response.status}: ${response.text}`);
    const { data } = response.json as { data: { id: string } };
    this.values.set(valueName, data.id);
    this.values.set(`${valueName}Etag`, response.headers["etag"] ?? "");
  },
);

Given(
  "{string} registered the MCP server {string} from the template {string} as {string}",
  async function (
    this: GatewayWorld,
    principal: string,
    server: string,
    template: string,
    valueName: string,
  ) {
    const owner = requirePrincipal(this, principal);
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: "/v1/servers",
      body: JSON.stringify({
        data: {
          type: "servers",
          attributes: {
            prefix: server,
            owner: { type: "user", id: owner.id },
            template: { id: template, variables: { port: new URL(requireMcpServer(this, server).url).port } },
          },
        },
      }),
    });
    const { response } = requireLastExchange(this);
    strictEqual(response.status, 201, `Registering ${server} answered ${response.status}: ${response.text}`);
    const { data } = response.json as { data: { id: string } };
    this.values.set(valueName, data.id);
    this.values.set(`${valueName}Etag`, response.headers["etag"] ?? "");
  },
);

Given(
  "{string} switched observe mode of {string} {string}",
  async function (this: GatewayWorld, principal: string, server: string, mode: string) {
    strictEqual(["on", "off"].includes(mode), true, `Observe mode is "on" or "off", not "${mode}".`);
    const read = await sendThroughProxy(this, {
      name: principal,
      method: "GET",
      path: `/v1/servers/${server}`,
    });
    strictEqual(
      read.response.status,
      200,
      `Reading ${server} answered ${read.response.status}: ${read.response.text}`,
    );
    const { response } = await sendThroughProxy(this, {
      name: principal,
      method: "PATCH",
      path: `/v1/servers/${server}`,
      headers: { "If-Match": read.response.headers["etag"] ?? "" },
      body: JSON.stringify({
        data: { type: "servers", id: server, attributes: { isObserved: mode === "on" } },
      }),
    });
    strictEqual(
      response.status,
      200,
      `Switching observe mode of ${server} answered ${response.status}: ${response.text}`,
    );
  },
);

Given(
  "the MCP server {string} has not answered for two check intervals",
  { timeout: 15_000 },
  async function (this: GatewayWorld, name: string) {
    await requireMcpServer(this, name).close();
    // Definition checks run every second in the tests (writeTestConfig); past two intervals the server's tools are stale.
    await new Promise((resolve) => setTimeout(resolve, 2_500));
  },
);

Given(
  "{string} registered the MCP server {string} with the credential mode {string} as {string}",
  async function (this: GatewayWorld, principal: string, server: string, mode: string, valueName: string) {
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: "/v1/servers",
      body: serverRegistrationOf(this, { principal, server, mode }),
    });
    rememberRegisteredServer(this, server, valueName);
  },
);

Given(
  "{string} registered the MCP server {string} with the credential mode {string} on the gateway directly as {string}",
  async function (this: GatewayWorld, principal: string, server: string, mode: string, valueName: string) {
    const bearerToken = await this.fakePlatform.mintProductJwt({
      principalId: requirePrincipal(this, principal).id,
    });
    await sendToGateway(this, {
      method: "POST",
      path: "/api/gateway/v1/servers",
      bearerToken,
      body: serverRegistrationOf(this, { principal, server, mode }),
    });
    rememberRegisteredServer(this, server, valueName);
  },
);

Given(
  "{string} registered the MCP server {string} with the prefix {string} as {string}",
  async function (this: GatewayWorld, principal: string, server: string, prefix: string, valueName: string) {
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: "/v1/servers",
      body: serverRegistrationOf(this, { principal, server, mode: "none", prefix }),
    });
    rememberRegisteredServer(this, server, valueName);
  },
);

/**
 * The JSON:API body that registers the stub MCP server `server` for `principal` with the credential mode `mode`,
 * with its name as the prefix unless `prefix` says otherwise.
 */
function serverRegistrationOf(
  world: GatewayWorld,
  input: {
    readonly principal: string;
    readonly server: string;
    readonly mode: string;
    readonly prefix?: string;
  },
): string {
  return JSON.stringify({
    data: {
      type: "servers",
      attributes: {
        name: `The ${input.server} server`,
        url: requireMcpServer(world, input.server).url,
        prefix: input.prefix ?? input.server,
        owner: { type: "user", id: requirePrincipal(world, input.principal).id },
        credentialMode: input.mode,
      },
    },
  });
}

/** Checks that the last request registered `server` and remembers its ID and ETag as `valueName`. */
function rememberRegisteredServer(world: GatewayWorld, server: string, valueName: string): void {
  const { response } = requireLastExchange(world);
  strictEqual(response.status, 201, `Registering ${server} answered ${response.status}: ${response.text}`);
  const { data } = response.json as { data: { id: string } };
  world.values.set(valueName, data.id);
  world.values.set(`${valueName}Etag`, response.headers["etag"] ?? "");
}

Given(
  "an MCP server {string} that wants the token {string} and has the tools {string}",
  async function (this: GatewayWorld, name: string, token: string, tools: string) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools), requiredToken: token });
  },
);

Given(
  "an MCP server {string} that wants the token {string} and has the tools {string} described as {string}",
  async function (this: GatewayWorld, name: string, token: string, tools: string, description: string) {
    await startMcpServer(this, name, { tools: stubToolsOf(tools, description), requiredToken: token });
  },
);
