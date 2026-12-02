import { When } from "@cucumber/cucumber";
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
