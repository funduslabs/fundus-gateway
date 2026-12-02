import { notStrictEqual, ok, strictEqual } from "node:assert/strict";
import { Then, When } from "@cucumber/cucumber";
import type { StubRequest } from "@funduslabs/mcp-gateway-upstream/testing";
import { interpolate, readJsonPointer, requireLastExchange, waitUntil } from "@funduslabs/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";

Then(
  "the MCP server {string} received {int} request(s)",
  function (this: GatewayWorld, name: string, count: number) {
    const { requests } = requireMcpServer(this, name);
    strictEqual(requests.length, count, `The MCP server ${name} received ${requests.length} requests.`);
  },
);

When("the MCP server {string} has received a request", async function (this: GatewayWorld, name: string) {
  const server = requireMcpServer(this, name);
  await waitUntil(() => (server.requests.length > 0 ? true : undefined), {
    timeoutMs: 10_000,
    description: `a request to the MCP server ${name}`,
  });
});

Then("the MCP server {string} received no call", function (this: GatewayWorld, name: string) {
  const calls = callsOf(this, name);
  strictEqual(calls.length, 0, `The MCP server ${name} received ${calls.length} calls.`);
});

Then(
  "the last call to the MCP server {string} has the header {string} {string}",
  function (this: GatewayWorld, name: string, header: string, expected: string) {
    strictEqual(lastCallOf(this, name).headers[header.toLowerCase()], interpolate(expected, this.values));
  },
);

Then(
  "the last call to the MCP server {string} has no header {string}",
  function (this: GatewayWorld, name: string, header: string) {
    strictEqual(lastCallOf(this, name).headers[header.toLowerCase()], undefined);
  },
);

Then(
  "the last call to the MCP server {string} has the value {string} at {string}",
  function (this: GatewayWorld, name: string, expected: string, pointer: string) {
    const value = readJsonPointer(lastCallOf(this, name).body, pointer);
    strictEqual(
      typeof value === "string" ? value : JSON.stringify(value),
      interpolate(expected, this.values),
    );
  },
);

Then(
  "the last call to the MCP server {string} continues the trace of the response",
  function (this: GatewayWorld, name: string) {
    const traceparent = lastCallOf(this, name).headers["traceparent"];
    const traceresponse = requireLastExchange(this).response.headers["traceresponse"];
    ok(typeof traceparent === "string", "The call carries no traceparent.");
    ok(traceresponse !== undefined, "The response carries no traceresponse.");
    // `00-<trace id>-<span id>-<flags>`: the same trace, a span of its own.
    const [, traceId, spanId] = traceparent.split("-");
    const [, responseTraceId, responseSpanId] = traceresponse.split("-");
    strictEqual(traceId, responseTraceId);
    notStrictEqual(spanId, responseSpanId);
  },
);

Then(
  "the MCP server {string} saw a call closed before its answer",
  async function (this: GatewayWorld, name: string) {
    const server = requireMcpServer(this, name);
    await waitUntil(() => (server.closedEarly() > 0 ? true : undefined), {
      timeoutMs: 5_000,
      description: `a call to the MCP server ${name} closed before its answer`,
    });
  },
);

/** The `tools/call` requests a stub MCP server received, in order. */
function callsOf(world: GatewayWorld, name: string): StubRequest[] {
  return requireMcpServer(world, name).requests.filter((request) => request.body["method"] === "tools/call");
}

/** The last `tools/call` a stub MCP server received. */
function lastCallOf(world: GatewayWorld, name: string): StubRequest {
  const call = callsOf(world, name).at(-1);
  if (call === undefined) throw new Error(`The MCP server ${name} received no call.`);
  return call;
}

When("the MCP server {string} has received a call", async function (this: GatewayWorld, name: string) {
  await waitUntil(() => (callsOf(this, name).length > 0 ? true : undefined), {
    timeoutMs: 10_000,
    description: `a call to the MCP server ${name}`,
  });
});

Then(
  "the last request of the MCP server {string} carried the header {string} with {string}",
  function (this: GatewayWorld, name: string, header: string, value: string) {
    const { requests } = requireMcpServer(this, name);
    const received = requests.at(-1)?.headers[header.toLowerCase()];
    strictEqual(received, value, `The last request to ${name} carried ${header}: ${String(received)}.`);
  },
);

Then(
  "no request of the MCP server {string} carried the header {string}",
  function (this: GatewayWorld, name: string, header: string) {
    const carrying = requireMcpServer(this, name).requests.filter(
      (request) => request.headers[header.toLowerCase()] !== undefined,
    );
    strictEqual(carrying.length, 0, `${carrying.length} requests to ${name} carried ${header}.`);
  },
);

Then(
  "the MCP server {string} receives a request with the header {string} {string}",
  async function (this: GatewayWorld, name: string, header: string, value: string) {
    const server = requireMcpServer(this, name);
    await waitUntil(
      () =>
        server.requests.some((request) => request.headers[header.toLowerCase()] === value) ? true : undefined,
      { timeoutMs: 10_000, description: `a request to the MCP server ${name} with ${header}` },
    );
  },
);
