import { notStrictEqual, ok, strictEqual } from "node:assert/strict";
import { Then, When } from "@cucumber/cucumber";
import type { StubRequest } from "../../support/stubs/servers/interfaces/StubRequest.ts";
import { interpolate, readJsonPointer, requireLastExchange, waitUntil } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";

Then(
  "the MCP server {string} received {int} request(s)",
  async function (this: GatewayWorld, name: string, count: number) {
    const requests = await requireMcpServer(this, name).requests();
    const methods = requests.map((request) => request.body["method"]).join(", ");
    strictEqual(
      requests.length,
      count,
      `The MCP server ${name} received ${requests.length} requests: ${methods}.`,
    );
  },
);

Then(
  "the MCP server {string} received the requests {string}",
  async function (this: GatewayWorld, name: string, methods: string) {
    const requests = await requireMcpServer(this, name).requests();
    strictEqual(requests.map((request) => request.body["method"]).join(", "), methods);
  },
);

Then(
  "the MCP server {string} received {int} {string} request(s)",
  async function (this: GatewayWorld, name: string, count: number, method: string) {
    const requests = await requireMcpServer(this, name).requests();
    const matching = requests.filter((request) => request.body["method"] === method);
    strictEqual(matching.length, count, `The MCP server ${name} received ${matching.length} ${method}.`);
  },
);

Then(
  "request {int} to the MCP server {string} has the header {string} {string}",
  async function (this: GatewayWorld, index: number, name: string, header: string, expected: string) {
    strictEqual((await requestOf(this, name, index)).headers[header.toLowerCase()], expected);
  },
);

Then(
  "request {int} to the MCP server {string} has no header {string}",
  async function (this: GatewayWorld, index: number, name: string, header: string) {
    strictEqual((await requestOf(this, name, index)).headers[header.toLowerCase()], undefined);
  },
);

Then(
  "request {int} to the MCP server {string} has the value {string} at {string}",
  async function (this: GatewayWorld, index: number, name: string, expected: string, pointer: string) {
    const value = readJsonPointer((await requestOf(this, name, index)).body, pointer);
    strictEqual(typeof value === "string" ? value : JSON.stringify(value), expected);
  },
);

When("the MCP server {string} has received a request", async function (this: GatewayWorld, name: string) {
  const server = requireMcpServer(this, name);
  await waitUntil(async () => ((await server.requests()).length > 0 ? true : undefined), {
    timeoutMs: 10_000,
    description: `a request to the MCP server ${name}`,
  });
});

Then("the MCP server {string} received no call", async function (this: GatewayWorld, name: string) {
  const calls = await callsOf(this, name);
  strictEqual(calls.length, 0, `The MCP server ${name} received ${calls.length} calls.`);
});

Then(
  "the last call to the MCP server {string} has the header {string} {string}",
  async function (this: GatewayWorld, name: string, header: string, expected: string) {
    strictEqual(
      (await lastCallOf(this, name)).headers[header.toLowerCase()],
      interpolate(expected, this.values),
    );
  },
);

Then(
  "the last call to the MCP server {string} has no header {string}",
  async function (this: GatewayWorld, name: string, header: string) {
    strictEqual((await lastCallOf(this, name)).headers[header.toLowerCase()], undefined);
  },
);

Then(
  "the last call to the MCP server {string} has the value {string} at {string}",
  async function (this: GatewayWorld, name: string, expected: string, pointer: string) {
    const value = readJsonPointer((await lastCallOf(this, name)).body, pointer);
    strictEqual(
      typeof value === "string" ? value : JSON.stringify(value),
      interpolate(expected, this.values),
    );
  },
);

Then(
  "the last call to the MCP server {string} continues the trace of the response",
  async function (this: GatewayWorld, name: string) {
    const traceparent = (await lastCallOf(this, name)).headers["traceparent"];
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
    await waitUntil(async () => ((await server.closedEarly()) > 0 ? true : undefined), {
      timeoutMs: 5_000,
      description: `a call to the MCP server ${name} closed before its answer`,
    });
  },
);

/** The request a stub MCP server received as number `index`, counted from 1. */
async function requestOf(world: GatewayWorld, name: string, index: number): Promise<StubRequest> {
  const request = (await requireMcpServer(world, name).requests())[index - 1];
  if (request === undefined) throw new Error(`The MCP server ${name} received no request ${index}.`);
  return request;
}

/** The `tools/call` requests a stub MCP server received, in order. */
async function callsOf(world: GatewayWorld, name: string): Promise<StubRequest[]> {
  const requests = await requireMcpServer(world, name).requests();
  return requests.filter((request) => request.body["method"] === "tools/call");
}

/** The last `tools/call` a stub MCP server received. */
async function lastCallOf(world: GatewayWorld, name: string): Promise<StubRequest> {
  const call = (await callsOf(world, name)).at(-1);
  if (call === undefined) throw new Error(`The MCP server ${name} received no call.`);
  return call;
}

When("the MCP server {string} has received a call", async function (this: GatewayWorld, name: string) {
  await waitUntil(async () => ((await callsOf(this, name)).length > 0 ? true : undefined), {
    timeoutMs: 10_000,
    description: `a call to the MCP server ${name}`,
  });
});

Then(
  "the last request of the MCP server {string} carried the header {string} with {string}",
  async function (this: GatewayWorld, name: string, header: string, value: string) {
    const requests = await requireMcpServer(this, name).requests();
    const received = requests.at(-1)?.headers[header.toLowerCase()];
    strictEqual(received, value, `The last request to ${name} carried ${header}: ${String(received)}.`);
  },
);

Then(
  "no request of the MCP server {string} carried the header {string}",
  async function (this: GatewayWorld, name: string, header: string) {
    const carrying = (await requireMcpServer(this, name).requests()).filter(
      (request) => request.headers[header.toLowerCase()] !== undefined,
    );
    strictEqual(carrying.length, 0, `${carrying.length} requests to ${name} carried ${header}.`);
  },
);

Then(
  "the MCP server {string} receives a request with the header {string} {string}",
  async function (this: GatewayWorld, name: string, header: string, value: string) {
    const server = requireMcpServer(this, name);
    let received: readonly StubRequest[] = [];
    await waitUntil(
      async () => {
        received = await server.requests();
        return received.some((request) => request.headers[header.toLowerCase()] === value) ? true : undefined;
      },
      { timeoutMs: 10_000, description: `a request to the MCP server ${name} with ${header}` },
    ).catch((error: unknown) => {
      // What it received instead, without header values: they may be credentials.
      const seen = received.map(
        (request) => `${String(request.body["method"])} [${Object.keys(request.headers).join(", ")}]`,
      );
      throw new Error(`${String(error)} It received: ${seen.join("; ") || "nothing"}.`, { cause: error });
    });
  },
);
