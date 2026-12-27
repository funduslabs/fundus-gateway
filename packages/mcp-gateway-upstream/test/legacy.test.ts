import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createUpstreamClient,
  LEGACY_PROTOCOL_VERSIONS,
  PROTOCOL_VERSION,
  type IUpstreamClient,
  type IUpstreamError,
  type IUpstreamHttpRequest,
  type IUpstreamServer,
  UPSTREAM_ERROR_CODES,
} from "@fundusstack/mcp-gateway-upstream";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { StubMcpServer } from "./support/interfaces/StubMcpServer.ts";
import type { StubMcpServerInput } from "./support/interfaces/StubMcpServerInput.ts";
import type { StubRequest } from "./support/interfaces/StubRequest.ts";
import type { StubTool } from "./support/interfaces/StubTool.ts";
import { startStubMcpServer } from "./support/startStubMcpServer.ts";

/** The mocked network the stub MCP servers answer on; nothing else is reachable. */
const network = setupServer();
beforeAll(() => network.listen({ onUnhandledFrame: "error" }));
afterAll(() => network.close());

/** Sends to the server with `fetch`, on the mocked network, following no redirect, as the way out does. */
async function sendDirectly(request: IUpstreamHttpRequest): Promise<IResult<Response, IUpstreamError>> {
  const { url, tenantId: _tenantId, ...init } = request;
  const sent = await attempt(() => fetch(url, { ...init, redirect: "manual" }));
  if (sent.isOk) return ok(sent.value);
  return err({
    code: "upstream_unreachable",
    detail: "The upstream server could not be reached.",
    status: 502,
  });
}

/** A client that sends straight to the stubs over `http`. */
function newClient(): IUpstreamClient {
  const created = createUpstreamClient({
    send: sendDirectly,
    isHttpAllowed: true,
    clientInfo: { name: "fundus-mcp-gateway", version: "1.2.3" },
    defaults: { timeoutMs: 2_000, maxResponseBytes: 64_000 },
    maxima: { timeoutMs: 5_000, maxResponseBytes: 128_000 },
  });
  if (!created.isOk) throw new Error(created.error.detail);
  return created.value;
}

/** The tools of every stub. */
const tools: StubTool[] = [
  { definition: { name: "search", inputSchema: { type: "object" } } },
  {
    definition: { name: "streamed", inputSchema: { type: "object" } },
    answer: { stream: true, progress: 2 },
  },
];

/** The server at `url` of a tenant. */
function at(url: string, tenantId = "tenant-a"): IUpstreamServer {
  return { url, tenantId };
}

/** The JSON-RPC methods of the requests. */
function methodsOf(requests: readonly StubRequest[]): unknown[] {
  return requests.map((request) => request.body["method"]);
}

/** The value of a result that must succeed. */
function valueOf<TValue>(result: IResult<TValue, IUpstreamError>): TValue {
  if (!result.isOk) throw new Error(result.error.detail, { cause: result.error });
  return result.value;
}

/** The code of a result that must fail. */
function codeOf(result: IResult<unknown, IUpstreamError>): string {
  if (result.isOk) throw new Error("The request did not fail.");
  return result.error.code;
}

describe("legacy servers", () => {
  const clients: IUpstreamClient[] = [];
  afterEach(() => {
    for (const client of clients.splice(0)) client.close();
  });

  /** A stub with the tools, and a client closed after the test. */
  function start(input: StubMcpServerInput): { stub: StubMcpServer; client: IUpstreamClient } {
    const client = newClient();
    clients.push(client);
    return { stub: startStubMcpServer(network, { tools, ...input }), client };
  }

  it("falls back to initialize and a session when a server wants one", async () => {
    const { stub, client } = start({ legacy: { protocolVersion: "2025-06-18" } });
    const listed = valueOf(await client.listTools(at(stub.url)));
    expect(listed.map((tool) => tool.name)).toEqual(["search", "streamed"]);
    expect(methodsOf(stub.requests)).toEqual([
      "tools/list",
      "initialize",
      "notifications/initialized",
      "tools/list",
    ]);
    const [probe, initialize, initialized, list] = stub.requests;
    expect(probe?.headers["mcp-protocol-version"]).toBe(PROTOCOL_VERSION);
    expect(initialize?.headers["mcp-protocol-version"]).toBeUndefined();
    expect(initialize?.headers["mcp-session-id"]).toBeUndefined();
    expect(initialize?.body["params"]).toEqual({
      protocolVersion: LEGACY_PROTOCOL_VERSIONS[0],
      capabilities: {},
      clientInfo: { name: "fundus-mcp-gateway", version: "1.2.3" },
    });
    const sessionId = initialized?.headers["mcp-session-id"];
    expect(sessionId).toMatch(/^[0-9a-f]{32}$/u);
    for (const request of [initialized, list]) {
      expect(request?.headers["mcp-protocol-version"]).toBe("2025-06-18");
      expect(request?.headers["mcp-session-id"]).toBe(sessionId);
      expect(request?.headers["mcp-method"]).toBeUndefined();
    }
    expect(list?.body["params"]).toEqual({});
  });

  it("keeps the era and the session for later requests", async () => {
    const { stub, client } = start({ legacy: {} });
    valueOf(await client.listTools(at(stub.url)));
    const before = stub.requests.length;
    valueOf(await client.listTools(at(stub.url)));
    const outcome = valueOf(await client.callTool(at(stub.url), { name: "search", arguments: { q: "x" } }));
    expect(outcome.result).toEqual({ content: [{ type: "text", text: 'search called with {"q":"x"}' }] });
    expect(methodsOf(stub.requests.slice(before))).toEqual(["tools/list", "tools/call"]);
  });

  it("calls a tool with the legacy params and relays progress", async () => {
    const { stub, client } = start({ legacy: { protocolVersion: "2025-11-25" } });
    const progress: unknown[] = [];
    const outcome = valueOf(
      await client.callTool(at(stub.url), {
        name: "streamed",
        arguments: {},
        progressToken: "p-1",
        requestState: "never sent",
        clientCapabilities: { elicitation: {} },
        onProgress: (params) => progress.push(params["progress"]),
      }),
    );
    expect(outcome.result).toBeDefined();
    expect(progress).toEqual([1, 2]);
    expect(stub.requests.at(-1)?.body["params"]).toEqual({
      name: "streamed",
      arguments: {},
      _meta: { progressToken: "p-1" },
    });
  });

  it("speaks to a legacy server without sessions", async () => {
    const { stub, client } = start({ legacy: { sessions: false } });
    expect(valueOf(await client.listTools(at(stub.url)))).toHaveLength(2);
    expect(methodsOf(stub.requests)).toEqual([
      "tools/list",
      "initialize",
      "notifications/initialized",
      "tools/list",
    ]);
    expect(stub.requests.some((request) => request.headers["mcp-session-id"] !== undefined)).toBe(false);
  });

  it("opens a new session once when the server forgot the old one", async () => {
    const { stub, client } = start({ legacy: {} });
    valueOf(await client.listTools(at(stub.url)));
    stub.endSessions();
    const before = stub.requests.length;
    expect(valueOf(await client.listTools(at(stub.url)))).toHaveLength(2);
    expect(methodsOf(stub.requests.slice(before))).toEqual([
      "tools/list",
      "initialize",
      "notifications/initialized",
      "tools/list",
    ]);
  });

  it("never shares a session across tenants or credentials", async () => {
    const { stub, client } = start({ legacy: {} });
    valueOf(await client.listTools(at(stub.url, "tenant-a")));
    valueOf(await client.listTools(at(stub.url, "tenant-a")));
    valueOf(await client.listTools(at(stub.url, "tenant-b")));
    valueOf(await client.listTools(at(stub.url, "tenant-b"), { headers: { authorization: "Bearer other" } }));
    const sessions = stub.requests
      .filter((request) => request.body["method"] === "tools/list")
      .map((request) => request.headers["mcp-session-id"])
      .filter((sessionId) => sessionId !== undefined);
    expect(methodsOf(stub.requests).filter((method) => method === "initialize")).toHaveLength(3);
    expect(sessions).toHaveLength(4);
    expect(new Set(sessions).size).toBe(3);
  });

  it("shares one initialize between concurrent requests", async () => {
    const { stub, client } = start({ legacy: {} });
    valueOf(await client.listTools(at(stub.url)));
    await Promise.all([
      client.listTools(at(stub.url, "tenant-c")),
      client.listTools(at(stub.url, "tenant-c")),
    ]);
    expect(methodsOf(stub.requests).filter((method) => method === "initialize")).toHaveLength(2);
  });

  it("asks a URL known as modern again when a legacy server took its place", async () => {
    const { stub, client } = start({});
    valueOf(await client.listTools(at(stub.url)));
    stub.setLegacy({});
    expect(valueOf(await client.listTools(at(stub.url)))).toHaveLength(2);
    expect(methodsOf(stub.requests)).toEqual([
      "tools/list",
      "tools/list",
      "initialize",
      "notifications/initialized",
      "tools/list",
    ]);
  });

  it("asks a URL known as legacy as MCP 2026-07-28 again when a modern server took its place", async () => {
    const { stub, client } = start({ legacy: {} });
    valueOf(await client.listTools(at(stub.url)));
    stub.setLegacy(undefined);
    const before = stub.requests.length;
    expect(valueOf(await client.listTools(at(stub.url)))).toHaveLength(2);
    const after = stub.requests.slice(before);
    expect(methodsOf(after)).toEqual(["tools/list", "tools/list"]);
    expect(after.at(-1)?.headers["mcp-protocol-version"]).toBe(PROTOCOL_VERSION);
    const later = stub.requests.length;
    valueOf(await client.listTools(at(stub.url)));
    expect(stub.requests).toHaveLength(later + 1);
  });

  it("refuses a server that speaks no version the gateway does", async () => {
    const { stub, client } = start({ legacy: { protocolVersion: "2024-11-05" } });
    expect(codeOf(await client.listTools(at(stub.url)))).toBe(UPSTREAM_ERROR_CODES.protocolError);
  });
});

describe("modern servers", () => {
  it("keep the first answer when a 400 of theirs leads to an initialize they refuse", async () => {
    const stub = startStubMcpServer(network, {
      tools: [{ definition: { name: "search", inputSchema: { type: "object" } }, answer: { status: 400 } }],
    });
    const client = newClient();
    valueOf(await client.listTools(at(stub.url)));
    expect(codeOf(await client.callTool(at(stub.url), { name: "search" }))).toBe(
      UPSTREAM_ERROR_CODES.httpError,
    );
    expect(methodsOf(stub.requests)).toEqual(["tools/list", "tools/call", "initialize"]);
    valueOf(await client.listTools(at(stub.url)));
    client.close();
  });

  it("are never asked to initialize after a recognized modern error", async () => {
    const methods: unknown[] = [];
    network.use(
      http.post("http://modern-only.test/mcp", async ({ request }) => {
        const body: unknown = await request.json();
        const id: unknown = typeof body === "object" && body !== null ? Reflect.get(body, "id") : null;
        methods.push(typeof body === "object" && body !== null ? Reflect.get(body, "method") : undefined);
        const error = {
          code: -32022,
          message: "Unsupported protocol version",
          data: { supported: ["2027-01-01"] },
        };
        return HttpResponse.json({ jsonrpc: "2.0", id, error }, { status: 400 });
      }),
    );
    const client = newClient();
    expect(codeOf(await client.listTools(at("http://modern-only.test/mcp")))).toBe(
      UPSTREAM_ERROR_CODES.rpcError,
    );
    expect(methods).toEqual(["tools/list"]);
    client.close();
  });
});
