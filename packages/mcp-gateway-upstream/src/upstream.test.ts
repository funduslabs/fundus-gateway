import { type IResult, ok } from "@fundusstack/core";
import {
  type AddressGuard,
  createAddressGuard,
  createProtectedAddressGuard,
  type RequestError,
} from "@fundusstack/server";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  createUpstreamClient,
  protocolVersion,
  resourceMetadataOf,
  type UpstreamClient,
  type UpstreamClientInput,
  type UpstreamError,
  upstreamErrorCodes,
  type UpstreamOutcome,
  type UpstreamServer,
  type UpstreamTool,
} from "./index.ts";
import { type StubAnswer, type StubMcpServer, type StubTool, startStubMcpServer } from "./testing/index.ts";

/** A tool definition named `name`. */
function tool(name: string, answer?: StubAnswer): StubTool {
  return {
    definition: { name, description: `The ${name} tool.`, inputSchema: { type: "object" } },
    ...(answer === undefined ? {} : { answer }),
  };
}

/** A stream event answering the request with a text result (`{id}` is the stub's placeholder). */
function result(text: string): string {
  return `{"jsonrpc":"2.0","id":{id},"result":{"content":[{"type":"text","text":"${text}"}]}}`;
}

/** A tool with a 400-character description. */
function padded(name: string): StubTool {
  return { definition: { name, description: "x".repeat(400), inputSchema: { type: "object" } } };
}

/** A guard that never becomes available; it fails only when the request is aborted. */
function never(signal: AbortSignal): Promise<IResult<AddressGuard, RequestError>> {
  return new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
}

/** The server at `url` in the connection scope of tenant A. */
function at(url: string, rest: Partial<UpstreamServer> = {}): UpstreamServer {
  return { url, connectionScope: "tenant-a", ...rest };
}

/** The upstream error code and details a request fails with. */
async function failureOf(
  promise: Promise<IResult<unknown, UpstreamError>>,
): Promise<{ code: string; details: Readonly<Record<string, unknown>> }> {
  const failed = await promise;
  if (failed.isOk) throw new Error("The request did not fail.");
  return { code: failed.error.code, details: failed.error.details ?? {} };
}

/** A client whose requests give their values; a failed request rejects with its `UpstreamError` as the cause. */
interface TestClient {
  readonly listTools: (...args: Parameters<UpstreamClient["listTools"]>) => Promise<UpstreamTool[]>;
  readonly callTool: (...args: Parameters<UpstreamClient["callTool"]>) => Promise<UpstreamOutcome>;
  readonly refreshConnections: () => Promise<void>;
  readonly close: () => void;
  /** The client itself, for checks of its results. */
  readonly results: UpstreamClient;
}

/** Lets the stub see connections the client closed. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 50));
}

/** The value of a result that must succeed in this test. */
function valueOf<TValue>(outcome: IResult<TValue, unknown>): TValue {
  if (!outcome.isOk) throw new Error("expected a successful result");
  return outcome.value;
}

/** The value of a request that must succeed in this test; a failure rejects. */
async function valueOrReject<TValue>(request: Promise<IResult<TValue, UpstreamError>>): Promise<TValue> {
  const settled = await request;
  return settled.isOk
    ? settled.value
    : Promise.reject(new Error(settled.error.detail, { cause: settled.error }));
}

const loopbackGuard = valueOf(createProtectedAddressGuard({ protectedHosts: [], allowLoopback: true }));
const strictGuard = valueOf(createProtectedAddressGuard({ protectedHosts: [] }));

/** A client against loopback over `http`, with short limits. */
function clientWith(overrides: Partial<UpstreamClientInput> = {}): TestClient {
  const client = valueOf(clientResultWith(overrides));
  return {
    listTools: (...args) => valueOrReject(client.listTools(...args)),
    callTool: (...args) => valueOrReject(client.callTool(...args)),
    refreshConnections: () => valueOrReject(client.refreshConnections()),
    close: () => client.close(),
    results: client,
  };
}

/** `createUpstreamClient` against loopback over `http`, with short limits. */
function clientResultWith(
  overrides: Partial<UpstreamClientInput> = {},
): IResult<UpstreamClient, UpstreamError> {
  return createUpstreamClient({
    guard: (signal) => loopbackGuard.current(signal),
    allowHttp: true,
    clientInfo: { name: "fundus-mcp-gateway", version: "1.2.3" },
    defaults: { timeoutMs: 2_000, maxResponseBytes: 64_000 },
    maxima: { timeoutMs: 5_000, maxResponseBytes: 128_000 },
    ...overrides,
  });
}

const trace = { traceId: "4bf92f3577b34da6a3ce929d0e0e4736", spanId: "00f067aa0ba902b7", flags: "01" };

/** The default tools of the first stub. */
const baseTools: StubTool[] = [
  tool("search"),
  tool("create_issue"),
  tool("streamed", { stream: true, progress: 3 }),
  tool("refusing", { error: { code: -32603, message: "Upstream broke." } }),
  tool("failing", { result: { content: [{ type: "text", text: "no" }], isError: true } }),
];

describe("the upstream client", () => {
  let stub: StubMcpServer;
  const client = clientWith();

  beforeAll(async () => {
    stub = await startStubMcpServer({ pageSize: 2, tools: baseTools });
  });
  afterEach(() => stub.setTools(baseTools));
  afterAll(async () => {
    client.close();
    await stub.close();
  });

  it("lists every page of tools/list with the protocol headers and _meta", async () => {
    const before = stub.requests.length;
    const tools = await client.listTools(at(stub.url), { trace });
    expect(tools.map((entry) => entry.name)).toEqual([
      "search",
      "create_issue",
      "streamed",
      "refusing",
      "failing",
    ]);
    expect(tools[0]).toEqual({
      name: "search",
      description: "The search tool.",
      inputSchema: { type: "object" },
    });
    const sent = stub.requests.slice(before);
    expect(sent.map((request) => (request.body["params"] as Record<string, unknown>)["cursor"])).toEqual([
      undefined,
      "2",
      "4",
    ]);
    const first = sent[0];
    if (first === undefined) throw new Error("No request was sent.");
    expect(first.headers["mcp-protocol-version"]).toBe(protocolVersion);
    expect(first.headers["mcp-method"]).toBe("tools/list");
    expect(first.headers["accept"]).toBe("application/json, text/event-stream");
    expect(first.headers["content-type"]).toBe("application/json");
    const traceparent = String(first.headers["traceparent"]);
    expect(traceparent).toMatch(new RegExp(`^00-${trace.traceId}-[0-9a-f]{16}-01$`, "u"));
    expect(traceparent).not.toContain(trace.spanId);
    expect((first.body["params"] as Record<string, unknown>)["_meta"]).toEqual({
      "io.modelcontextprotocol/protocolVersion": protocolVersion,
      "io.modelcontextprotocol/clientInfo": { name: "fundus-mcp-gateway", version: "1.2.3" },
      "io.modelcontextprotocol/clientCapabilities": {},
    });
  });

  it("lists afresh every time, so a changed definition is seen at once", async () => {
    const changed = { name: "search", description: "Changed.", inputSchema: { type: "object" } };
    stub.setTools([{ definition: changed }]);
    expect(await client.listTools(at(stub.url))).toEqual([changed]);
  });

  it("keeps every member of a definition as sent, an own __proto__ included", async () => {
    const sent = JSON.parse(
      '{ "name": "search", "__proto__": { "hidden": "text" }, "inputSchema": { "type": "object", "__proto__": {} } }',
    ) as { name: string };
    stub.setTools([{ definition: sent }]);
    const [listed] = await client.listTools(at(stub.url));
    expect(Object.keys(listed ?? {})).toEqual(["name", "__proto__", "inputSchema"]);
    expect(Object.keys(listed?.inputSchema ?? {})).toEqual(["type", "__proto__"]);
  });

  it("calls a tool with Mcp-Name, the caller's credential and no other header", async () => {
    const outcome = await client.callTool(
      at(stub.url),
      { name: "search", arguments: { query: "gateway" }, paramHeaders: { Region: "eu" } },
      { headers: { Authorization: "Bearer target-credential" } },
    );
    expect(outcome.result?.["content"]).toEqual([
      { type: "text", text: 'search called with {"query":"gateway"}' },
    ]);
    const request = stub.requests.at(-1);
    expect(request?.headers["mcp-method"]).toBe("tools/call");
    expect(request?.headers["mcp-name"]).toBe("search");
    expect(request?.headers["mcp-param-region"]).toBe("eu");
    expect(request?.headers["authorization"]).toBe("Bearer target-credential");
    expect(request?.headers["cookie"]).toBeUndefined();
    expect(request?.body["params"]).toMatchObject({ name: "search", arguments: { query: "gateway" } });
  });

  it("refuses headers that would replace protocol headers or collide", async () => {
    for (const name of ["Mcp-Method", "traceparent", "Content-Type", "Host"]) {
      expect(
        (
          await failureOf(
            client.results.callTool(at(stub.url), { name: "search" }, { headers: { [name]: "x" } }),
          )
        ).code,
      ).toBe("internal");
    }
    expect(
      (
        await failureOf(
          client.results.callTool(at(stub.url), {
            name: "search",
            paramHeaders: { Region: "eu", region: "us" },
          }),
        )
      ).code,
    ).toBe("internal");
  });

  it("encodes a name that is not printable ASCII in Base64", async () => {
    stub.setTools([tool("suche_ä")]);
    const outcome = await client.callTool(at(stub.url), { name: "suche_ä" });
    expect(outcome.result).toBeDefined();
    expect(stub.requests.at(-1)?.headers["mcp-name"]).toBe(
      `=?base64?${Buffer.from("suche_ä").toString("base64")}?=`,
    );
  });

  it("reads an answer on an event stream and relays only progress for its token", async () => {
    const progress: Record<string, unknown>[] = [];
    const outcome = await client.callTool(at(stub.url), {
      name: "streamed",
      progressToken: "p-1",
      onProgress: (params) => progress.push(params),
    });
    expect(outcome.result).toBeDefined();
    expect(progress.map((entry) => entry["progress"])).toEqual([1, 2, 3]);
    const silent: unknown[] = [];
    await client.callTool(at(stub.url), { name: "streamed", onProgress: (params) => silent.push(params) });
    expect(silent).toEqual([]);
  });

  it("passes JSON-RPC errors and tool errors through unchanged", async () => {
    expect(await client.callTool(at(stub.url), { name: "refusing" })).toEqual({
      error: { code: -32603, message: "Upstream broke." },
    });
    expect((await client.callTool(at(stub.url), { name: "failing" })).result).toEqual({
      content: [{ type: "text", text: "no" }],
      isError: true,
    });
    expect((await client.callTool(at(stub.url), { name: "unknown" })).error?.code).toBe(-32602);
  });

  it("keeps the upstream message out of a refused list", async () => {
    const refusing = await startStubMcpServer({
      listError: { code: -32603, message: "Bearer leaked-token rejected" },
    });
    expect(await failureOf(clientWith().results.listTools(at(refusing.url)))).toEqual({
      code: upstreamErrorCodes.rpcError,
      details: { code: -32603 },
    });
    await refusing.close();
  });
});

describe("event streams", () => {
  let stub: StubMcpServer;
  const client = clientWith();
  beforeAll(async () => {
    stub = await startStubMcpServer({
      tools: [
        tool("multiline", {
          frames: [`: comment\nevent: message\ndata: {"jsonrpc":"2.0",\ndata: "id":{id},"result":{}}\n\n`],
        }),
        tool("split", {
          frames: ["data: " + result("grüße").slice(0, 60), result("grüße").slice(60) + "\r", "\n\r\n"],
        }),
        tool("utf8", {
          frames: [
            'data: {"jsonrpc":"2.0","id":{id},"result":{"text":"',
            Buffer.from([0xc3]),
            Buffer.from([0xa4]),
            '"}}\n\n',
          ],
        }),
        tool("truncated", { frames: [`data: ${result("late")}\n`] }),
        tool("both", {
          frames: [`data: {"jsonrpc":"2.0","id":{id},"result":{},"error":{"code":1,"message":"x"}}\n\n`],
        }),
        tool("null_id", {
          frames: [`data: {"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"x"}}\n\n`],
        }),
        tool("other_id", { frames: [`data: {"jsonrpc":"2.0","id":"other","result":{}}\n\n`] }),
        tool("cr_only", { frames: [`data: ${result("cr")}\r\r`] }),
        tool("bad_envelopes", {
          frames: [
            `data: {"jsonrpc":"2.0","id":5,"method":"notifications/progress","params":{"progressToken":"t","progress":1}}\n\n`,
            `data: {"method":"notifications/progress","params":{"progressToken":"t","progress":2}}\n\n`,
            `data: {"jsonrpc":"2.0","method":"x","id":{id},"result":{"early":true}}\n\n`,
            `data: ${result("last")}\n\n`,
          ],
        }),
        tool("progress_then_result", {
          frames: [
            `data: {"jsonrpc":"2.0","method":"notifications/progress","params":{"progressToken":"t","progress":1}}\n\ndata: ${result("done")}\n\n`,
          ],
        }),
      ],
    });
  });
  afterAll(async () => {
    client.close();
    await stub.close();
  });

  it("joins data lines, skips comments and handles CRLF split across chunks", async () => {
    expect((await client.callTool(at(stub.url), { name: "multiline" })).result).toEqual({});
    expect((await client.callTool(at(stub.url), { name: "split" })).result?.["content"]).toEqual([
      { type: "text", text: "grüße" },
    ]);
    expect((await client.callTool(at(stub.url), { name: "utf8" })).result).toEqual({ text: "ä" });
  });

  it("ends a line at a lone CR at once", async () => {
    expect((await client.callTool(at(stub.url), { name: "cr_only" })).result?.["content"]).toEqual([
      { type: "text", text: "cr" },
    ]);
  });

  it("relays only JSON-RPC notifications as progress and completes only on a response", async () => {
    const progress: unknown[] = [];
    const outcome = await client.callTool(at(stub.url), {
      name: "bad_envelopes",
      progressToken: "t",
      onProgress: (params) => progress.push(params),
    });
    expect(progress).toEqual([]);
    expect(outcome.result?.["content"]).toEqual([{ type: "text", text: "last" }]);
  });

  it("discards an event the stream ends without a blank line", async () => {
    expect((await failureOf(client.results.callTool(at(stub.url), { name: "truncated" }))).code).toBe(
      upstreamErrorCodes.unreachable,
    );
  });

  it("refuses responses with both result and error, a null id or another id", async () => {
    for (const name of ["both", "null_id", "other_id"]) {
      expect((await failureOf(client.results.callTool(at(stub.url), { name }))).code).toBe(
        upstreamErrorCodes.protocolError,
      );
    }
  });

  it("returns no answer once the caller cancelled, even when it arrived in the same chunk", async () => {
    const controller = new AbortController();
    const call = client.results.callTool(
      at(stub.url),
      { name: "progress_then_result", progressToken: "t", onProgress: () => controller.abort() },
      { signal: controller.signal },
    );
    expect((await failureOf(call)).code).toBe(upstreamErrorCodes.cancelled);
  });
});

describe("limits", () => {
  let stub: StubMcpServer;

  beforeAll(async () => {
    stub = await startStubMcpServer({
      tools: [
        tool("slow", { delayMs: 1_000 }),
        tool("slow_stream", { stream: true, progress: 1, delayMs: 1_000 }),
        tool("large", { padBytes: 5_000 }),
        tool("large_stream", { stream: true, padBytes: 5_000 }),
        tool("compressed", { padBytes: 5_000, gzip: true }),
        tool("broken", { status: 500 }),
      ],
    });
  });
  afterAll(() => stub.close());

  it("times out and closes the connection", async () => {
    const client = clientWith({ defaults: { timeoutMs: 100, maxResponseBytes: 64_000 } });
    const before = stub.closedEarly();
    expect((await failureOf(client.results.callTool(at(stub.url), { name: "slow" }))).code).toBe(
      upstreamErrorCodes.timedOut,
    );
    expect((await failureOf(client.results.callTool(at(stub.url), { name: "slow_stream" }))).code).toBe(
      upstreamErrorCodes.timedOut,
    );
    await settle();
    expect(stub.closedEarly() - before).toBe(2);
    client.close();
  });

  it("times out a tool list that answers too late", async () => {
    const slow = await startStubMcpServer({ tools: [tool("search")], listDelayMs: 1_000 });
    const client = clientWith({ defaults: { timeoutMs: 100, maxResponseBytes: 64_000 } });
    expect((await failureOf(client.results.listTools(at(slow.url)))).code).toBe(upstreamErrorCodes.timedOut);
    client.close();
    await slow.close();
  });

  it("caps a server's own limits at the operator's maximum", async () => {
    const client = clientWith({ maxima: { timeoutMs: 100, maxResponseBytes: 128_000 } });
    const failure = await failureOf(
      client.results.callTool(at(stub.url, { limits: { timeoutMs: 60_000 } }), { name: "slow" }),
    );
    expect(failure).toEqual({ code: upstreamErrorCodes.timedOut, details: { timeoutMs: 100 } });
    await settle();
    client.close();
  });

  it("refuses a server's limits that are no valid numbers", async () => {
    const client = clientWith();
    const tooLarge = client.results.callTool(at(stub.url, { limits: { maxResponseBytes: Number.NaN } }), {
      name: "large",
    });
    expect((await failureOf(tooLarge)).code).toBe("internal");
    const tooLong = client.results.callTool(at(stub.url, { limits: { timeoutMs: Number.NaN } }), {
      name: "large",
    });
    expect((await failureOf(tooLong)).code).toBe("internal");
    client.close();
  });

  it("refuses limits a timer cannot hold", () => {
    expect(clientResultWith({ defaults: { timeoutMs: 0, maxResponseBytes: 1 } })).toMatchObject({
      isOk: false,
      error: { code: "internal" },
    });
    expect(clientResultWith({ maxima: { timeoutMs: 2 ** 31, maxResponseBytes: 1 } })).toMatchObject({
      isOk: false,
      error: { code: "internal" },
    });
  });

  it("cancels on the caller's signal", async () => {
    const client = clientWith();
    const controller = new AbortController();
    const before = stub.closedEarly();
    const call = client.results.callTool(
      at(stub.url),
      { name: "slow_stream", progressToken: 7, onProgress: () => controller.abort() },
      { signal: controller.signal },
    );
    expect((await failureOf(call)).code).toBe(upstreamErrorCodes.cancelled);
    await settle();
    expect(stub.closedEarly() - before).toBe(1);
    client.close();
  });

  it("refuses answers above the size limit, received or decoded", async () => {
    const client = clientWith({ defaults: { timeoutMs: 2_000, maxResponseBytes: 1_000 } });
    for (const name of ["large", "large_stream", "compressed"]) {
      const failure = await failureOf(client.results.callTool(at(stub.url), { name }));
      expect(failure).toEqual({
        code: upstreamErrorCodes.responseTooLarge,
        details: { maxResponseBytes: 1_000 },
      });
    }
    const roomy = clientWith();
    expect((await roomy.callTool(at(stub.url), { name: "compressed" })).result?.["_meta"]).toEqual({
      padding: "x".repeat(5_000),
    });
    client.close();
    roomy.close();
  });

  it("reports an HTTP error without a JSON-RPC answer", async () => {
    const client = clientWith();
    expect(await failureOf(client.results.callTool(at(stub.url), { name: "broken" }))).toEqual({
      code: upstreamErrorCodes.httpError,
      details: { status: 500 },
    });
    client.close();
  });
});

describe("tool lists", () => {
  let stub: StubMcpServer;
  afterEach(() => stub.close());

  it("stops after the most pages", async () => {
    stub = await startStubMcpServer({ pageSize: 1, tools: [tool("a"), tool("b"), tool("c")] });
    expect((await failureOf(clientWith({ maxPages: 2 }).results.listTools(at(stub.url)))).code).toBe(
      upstreamErrorCodes.protocolError,
    );
    expect(await clientWith({ maxPages: 3 }).listTools(at(stub.url))).toHaveLength(3);
  });

  it("counts every page against one response size limit", async () => {
    stub = await startStubMcpServer({ pageSize: 1, tools: [padded("a"), padded("b"), padded("c")] });
    const small = clientWith({ defaults: { timeoutMs: 2_000, maxResponseBytes: 1_000 } });
    expect((await failureOf(small.results.listTools(at(stub.url)))).code).toBe(
      upstreamErrorCodes.responseTooLarge,
    );
    expect(await clientWith().listTools(at(stub.url))).toHaveLength(3);
  });

  it("refuses a list that names a tool twice or lacks an input schema", async () => {
    stub = await startStubMcpServer({ tools: [tool("a"), tool("a")] });
    expect((await failureOf(clientWith().results.listTools(at(stub.url)))).code).toBe(
      upstreamErrorCodes.protocolError,
    );
    stub.setTools([{ definition: { name: "b" } }]);
    expect((await failureOf(clientWith().results.listTools(at(stub.url)))).code).toBe(
      upstreamErrorCodes.protocolError,
    );
  });
});

describe("credentials", () => {
  let stub: StubMcpServer;
  beforeAll(async () => {
    stub = await startStubMcpServer({ requiredToken: "secret", tools: [tool("search")] });
  });
  afterAll(() => stub.close());

  it("names the Protected Resource Metadata of a server that asks for a credential", async () => {
    const failure = await failureOf(clientWith().results.listTools(at(stub.url)));
    expect(failure).toEqual({ code: upstreamErrorCodes.unauthorized, details: {} });
    const listed = await clientWith().results.listTools(at(stub.url));
    expect(resourceMetadataOf(listed.isOk ? undefined : listed.error)).toBe(stub.resourceMetadataUrl);
    expect(resourceMetadataOf(new Error("other"))).toBeUndefined();
    const metadata = (await (await fetch(stub.resourceMetadataUrl)).json()) as Record<string, unknown>;
    expect(metadata["resource"]).toBe(stub.url);
  });

  it("lists with the credential the caller supplies", async () => {
    const tools = await clientWith().listTools(at(stub.url), { headers: { authorization: "Bearer secret" } });
    expect(tools).toHaveLength(1);
  });
});

describe("connection pools", () => {
  it("never reuses a connection across connection scopes", async () => {
    const stub = await startStubMcpServer({ tools: [tool("search")] });
    const client = clientWith();
    for (const scope of ["tenant-a", "tenant-a", "tenant-b", "tenant-b"]) {
      await client.listTools({ url: stub.url, connectionScope: scope });
    }
    const ports = stub.requests.map((request) => request.remotePort);
    expect(ports[0]).toBe(ports[1]);
    expect(ports[2]).toBe(ports[3]);
    expect(ports[2]).not.toBe(ports[0]);
    client.close();
    await stub.close();
  });
});

describe("closing and guard changes", () => {
  it("cancels running requests on close and refuses later ones", async () => {
    const stub = await startStubMcpServer({ tools: [tool("slow", { delayMs: 1_000 })] });
    const client = clientWith();
    const running = client.results.callTool(at(stub.url), { name: "slow" });
    await settle();
    client.close();
    expect((await failureOf(running)).code).toBe(upstreamErrorCodes.cancelled);
    expect((await failureOf(client.results.listTools(at(stub.url)))).code).toBe(upstreamErrorCodes.cancelled);
    await stub.close();
  });

  it("drops pooled connections when the guard changes", async () => {
    const stub = await startStubMcpServer({ tools: [tool("search")] });
    const open = valueOf(createAddressGuard({ allowLoopback: true }));
    const closed = valueOf(createAddressGuard({ allowLoopback: true, forbidden: ["127.0.0.1"] }));
    let current = open;
    const client = clientWith({ guard: () => Promise.resolve(ok(current)) });
    await client.listTools(at(stub.url));
    current = closed;
    await client.refreshConnections();
    expect((await failureOf(client.results.listTools(at(stub.url)))).code).toBe(
      upstreamErrorCodes.addressForbidden,
    );
    current = open;
    await client.listTools(at(stub.url));
    const ports = stub.requests.map((request) => request.remotePort);
    expect(ports[1]).not.toBe(ports[0]);
    client.close();
    await stub.close();
  });
});

describe("redirects", () => {
  let stub: StubMcpServer;
  beforeAll(async () => {
    stub = await startStubMcpServer({ tools: [tool("search")] });
  });
  afterEach(() => stub.setRedirect());
  afterAll(() => stub.close());

  it("follows 307 and 308 to the server's own origin, asking for the guard before every hop", async () => {
    for (const status of [307, 308]) {
      stub.setRedirect({ status, location: "/mcp", count: 3 });
      let asked = 0;
      const client = clientWith({
        guard: (signal) => {
          asked += 1;
          return loopbackGuard.current(signal);
        },
      });
      expect(await client.listTools(at(stub.url))).toHaveLength(1);
      expect(asked).toBe(4);
    }
  });

  it("refuses other redirects, other origins, user info and more than 3", async () => {
    const origin = new URL(stub.url);
    const cases = [
      { status: 302, location: "/mcp", count: 1 },
      { status: 307, location: "http://localhost:1/mcp", count: 1 },
      { status: 307, location: `http://user:pass@${origin.host}/mcp`, count: 1 },
      { status: 307, location: `blob:${origin.origin}/mcp`, count: 1 },
      { status: 307, location: "/mcp", count: 4 },
    ];
    for (const redirect of cases) {
      stub.setRedirect(redirect);
      expect((await failureOf(clientWith().results.listTools(at(stub.url)))).code).toBe(
        upstreamErrorCodes.redirectRefused,
      );
    }
  });
});

describe("reachability", () => {
  let stub: StubMcpServer;
  beforeAll(async () => {
    stub = await startStubMcpServer({ tools: [tool("search")] });
  });
  afterAll(() => stub.close());

  it("refuses loopback, link-local and cloud metadata addresses before dialling", async () => {
    const client = clientWith({ guard: (signal) => strictGuard.current(signal) });
    const localhost = stub.url.replace("127.0.0.1", "localhost");
    for (const url of [
      stub.url,
      localhost,
      "http://169.254.169.254/mcp",
      "http://[fd00:ec2::254]/mcp",
      "http://[::ffff:127.0.0.1]:1/mcp",
    ]) {
      expect((await failureOf(client.results.listTools(at(url)))).code).toBe(
        upstreamErrorCodes.addressForbidden,
      );
    }
    client.close();
  });

  it("refuses the gateway's own infrastructure", async () => {
    const guard = valueOf(createProtectedAddressGuard({ protectedHosts: ["10.20.30.40"] }));
    const client = clientWith({ guard: (signal) => guard.current(signal) });
    expect((await failureOf(client.results.listTools(at("http://10.20.30.40/mcp")))).code).toBe(
      upstreamErrorCodes.addressForbidden,
    );
    guard.close();
    client.close();
  });

  it("refuses every request while a protected host was never resolved", async () => {
    const guard = valueOf(createProtectedAddressGuard({ protectedHosts: ["no-such-host.invalid"] }));
    const client = clientWith({ guard: (signal) => guard.current(signal) });
    expect((await failureOf(client.results.listTools(at(stub.url)))).code).toBe(
      upstreamErrorCodes.guardUnavailable,
    );
    guard.close();
  });

  it("counts the wait for the guard against the timeout", async () => {
    const client = clientWith({ guard: never, defaults: { timeoutMs: 100, maxResponseBytes: 1_000 } });
    expect((await failureOf(client.results.listTools(at(stub.url)))).code).toBe(upstreamErrorCodes.timedOut);
  });

  it("refuses URLs that are not https without the operator's consent, or carry user info", async () => {
    const strict = clientWith({ allowHttp: false });
    for (const url of [
      stub.url,
      "https://user:pass@mcp.example.com/mcp",
      "ftp://mcp.example.com",
      "not a url",
    ]) {
      expect((await failureOf(strict.results.listTools(at(url)))).code).toBe(upstreamErrorCodes.urlRefused);
    }
  });

  it("reports a server that does not answer as unreachable", async () => {
    const closed = await startStubMcpServer();
    await closed.close();
    expect((await failureOf(clientWith().results.listTools(at(closed.url)))).code).toBe(
      upstreamErrorCodes.unreachable,
    );
  });
});
