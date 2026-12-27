import { When } from "@cucumber/cucumber";
import type { IServiceProcess } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { sendMcpMessage } from "../../support/http/sendMcpMessage.ts";
import { mcpRequestOf } from "../../support/mcpRequestOf.ts";
import { requireProductSlug } from "../../support/requireProductSlug.ts";

When(
  "{string} sends the MCP request {string} to {string} on {string}",
  async function (this: GatewayWorld, name: string, method: string, path: string, product: string) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: mcpRequestOf(method) });
  },
);

When(
  "{string} sends the MCP request {string} to {string} on {string} with the header {string} {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    header: string,
    value: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: mcpRequestOf(method), headers: { [header]: value } });
  },
);

When(
  "{string} sends the MCP request {string} to {string} on {string} with the headers {string} {string} and {string} {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    header: string,
    value: string,
    otherHeader: string,
    otherValue: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, {
      name,
      path,
      body: mcpRequestOf(method),
      headers: { [header]: value, [otherHeader]: otherValue },
    });
  },
);

When(
  "{string} sends the MCP request {string} to {string} on {string} without the header {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    header: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: mcpRequestOf(method), without: [header] });
  },
);

When(
  "{string} sends the MCP request {string} to {string} on {string} through the application {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    application: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: mcpRequestOf(method), application });
  },
);

When(
  "{string} sends the MCP request {string} to {string} on the gateway directly",
  async function (this: GatewayWorld, name: string, method: string, path: string) {
    await sendMcpMessage(this, { name, path, body: mcpRequestOf(method), direct: true });
  },
);

When(
  "{string} sends the MCP request {string} to {string} on the second gateway",
  async function (this: GatewayWorld, name: string, method: string, path: string) {
    await sendMcpMessage(this, {
      name,
      path,
      body: mcpRequestOf(method),
      direct: true,
      service: requireSecondGateway(this),
    });
  },
);

When(
  "{string} calls the MCP tool {string} at {string} on the second gateway with the arguments {string}",
  async function (this: GatewayWorld, name: string, tool: string, path: string, args: string) {
    await sendMcpMessage(this, {
      name,
      path,
      body: toolCallOf(tool, args),
      direct: true,
      service: requireSecondGateway(this),
    });
  },
);

When(
  "{string} sends the MCP request {string} padded to {int} bytes to {string} on {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    size: number,
    path: string,
    product: string,
  ) {
    requireProductSlug(this, product);
    const unpadded = mcpRequestOf(method, { padding: "" }).length;
    const body = mcpRequestOf(method, { padding: "x".repeat(Math.max(size - unpadded, 0)) });
    await sendMcpMessage(this, { name, path, body });
  },
);

When(
  "{string} sends the MCP message to {string} on {string}:",
  async function (this: GatewayWorld, name: string, path: string, product: string, body: string) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body });
  },
);

When(
  "{string} sends the MCP message to {string} on {string} with the header {string} {string}:",
  async function (
    this: GatewayWorld,
    name: string,
    path: string,
    product: string,
    header: string,
    value: string,
    body: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body, headers: { [header]: value } });
  },
);

When(
  "{string} sends the MCP request {string} with the cursor {string} to {string} on {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    cursor: string,
    path: string,
    product: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: mcpRequestOf(method, { cursor }) });
  },
);

When(
  "{string} calls the MCP tool {string} at {string} on {string} with the arguments {string}",
  async function (
    this: GatewayWorld,
    name: string,
    tool: string,
    path: string,
    product: string,
    args: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: toolCallOf(tool, args) });
  },
);

When(
  "{string} calls the MCP tool {string} at {string} on {string} through the application {string} with the arguments {string}",
  async function (
    this: GatewayWorld,
    name: string,
    tool: string,
    path: string,
    product: string,
    application: string,
    args: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: toolCallOf(tool, args), application });
  },
);

When(
  "{string} calls the MCP tool {string} at {string} on {string} with the arguments {string} and the progress token {string}",
  async function (
    this: GatewayWorld,
    name: string,
    tool: string,
    path: string,
    product: string,
    args: string,
    progressToken: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: toolCallOf(tool, args, { progressToken }) });
  },
);

When(
  "{string} calls the MCP tool {string} at {string} on {string} with the arguments {string} and without the header {string}",
  async function (
    this: GatewayWorld,
    name: string,
    tool: string,
    path: string,
    product: string,
    args: string,
    header: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: toolCallOf(tool, args), without: [header] });
  },
);

When(
  "{string} calls the MCP tool {string} at {string} on {string} with the arguments {string} and the header {string} {string}",
  async function (
    this: GatewayWorld,
    name: string,
    tool: string,
    path: string,
    product: string,
    args: string,
    header: string,
    value: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, { name, path, body: toolCallOf(tool, args), headers: { [header]: value } });
  },
);

When(
  "{string} calls the MCP tool {string} at {string} on {string} with the arguments {string} and the headers {string} {string} and {string} {string}",
  async function (
    this: GatewayWorld,
    name: string,
    tool: string,
    path: string,
    product: string,
    args: string,
    header: string,
    value: string,
    otherHeader: string,
    otherValue: string,
  ) {
    requireProductSlug(this, product);
    await sendMcpMessage(this, {
      name,
      path,
      body: toolCallOf(tool, args),
      headers: { [header]: value, [otherHeader]: otherValue },
    });
  },
);

When(
  "{string} starts calling the MCP tool {string} at {string} on {string}",
  function (this: GatewayWorld, name: string, tool: string, path: string, product: string) {
    requireProductSlug(this, product);
    const client = new AbortController();
    const done = sendMcpMessage(this, { name, path, body: toolCallOf(tool, "{}"), signal: client.signal });
    this.backgroundCalls.push({ client, done });
  },
);

When("the client of the call in the background goes away", function (this: GatewayWorld) {
  for (const call of this.backgroundCalls) call.client.abort();
});

When(
  "the call in the background has been answered",
  { timeout: 15_000 },
  async function (this: GatewayWorld) {
    await Promise.all(this.backgroundCalls.map((call) => call.done));
  },
);

/** A `tools/call` of the exposed name with the arguments as JSON, and further `_meta`. */
function toolCallOf(tool: string, args: string, meta: Readonly<Record<string, unknown>> = {}): string {
  return mcpRequestOf("tools/call", { name: tool, arguments: JSON.parse(args) as unknown }, meta);
}

/** The gateway container `Given a second gateway` started. */
function requireSecondGateway(world: GatewayWorld): IServiceProcess {
  const [replica] = world.replicas;
  if (replica === undefined) throw new Error('No second gateway: add "Given a second gateway".');
  return replica;
}
