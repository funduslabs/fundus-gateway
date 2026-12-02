import { isFundusError } from "@funduslabs/core";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  createUpstreamClient,
  createUpstreamGuard,
  protocolVersion,
  type UpstreamClient,
  type UpstreamClientInput,
  upstreamErrorCodes,
} from "./index.ts";
import { type StubMcpServer, type StubTool, startStubMcpServer } from "./testing/index.ts";

/** A tool definition named `name`. */
function tool(name: string, answer?: StubTool["answer"]): StubTool {
  return {
    definition: { name, description: `The ${name} tool.`, inputSchema: { type: "object" } },
    ...(answer === undefined ? {} : { answer }),
  };
}

/** The upstream error code a promise fails with. */
async function failureOf(
  promise: Promise<unknown>,
): Promise<{ code: string; details: Record<string, unknown> }> {
  try {
    await promise;
  } catch (error) {
    if (isFundusError(error)) return { code: error.code, details: error.details ?? {} };
    throw error;
  }
  throw new Error("The promise did not fail.");
}

const loopbackGuard = createUpstreamGuard({ protectedHosts: [], allowLoopback: true });
const strictGuard = createUpstreamGuard({ protectedHosts: [] });

/** A client against loopback over `http`, with short limits. */
function clientWith(overrides: Partial<UpstreamClientInput> = {}): UpstreamClient {
  return createUpstreamClient({
    guard: () => loopbackGuard.current(),
    allowHttp: true,
    clientInfo: { name: "fundus-mcp-gateway", version: "1.2.3" },
    defaults: { timeoutMs: 2_000, maxResponseBytes: 64_000 },
    maxima: { timeoutMs: 5_000, maxResponseBytes: 128_000 },
    ...overrides,
  });
}

/** Lets the stub see connections the client closed. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 50));
}

const trace = { traceId: "4bf92f3577b34da6a3ce929d0e0e4736", spanId: "00f067aa0ba902b7", flags: "01" };

describe("the upstream client", () => {
  let stub: StubMcpServer;
  const client = clientWith();

  beforeAll(async () => {
    stub = await startStubMcpServer({
      pageSize: 2,
      requiredToken: undefined,
      tools: [
        tool("search"),
        tool("create_issue"),
        tool("streamed", { stream: true, progress: 3 }),
        tool("refusing", { error: { code: -32603, message: "Upstream broke." } }),
        tool("failing", { result: { content: [{ type: "text", text: "no" }], isError: true } }),
      ],
    });
  });
  afterAll(async () => {
    client.close();
    await stub.close();
  });

  it("lists every page of tools/list with the protocol headers and _meta", async () => {
    const before = stub.requests.length;
    const tools = await client.listTools({ url: stub.url }, { trace });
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
    expect(sent).toHaveLength(3);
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
    expect(await client.listTools({ url: stub.url })).toEqual([changed]);
    stub.setTools([tool("search"), tool("create_issue"), tool("streamed", { stream: true, progress: 3 })]);
    expect(await client.listTools({ url: stub.url })).toHaveLength(3);
  });

  it("calls a tool with Mcp-Name, the caller's credential and no other header", async () => {
    const outcome = await client.callTool(
      { url: stub.url },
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

  it("refuses credential headers that would replace protocol headers", async () => {
    for (const name of ["Mcp-Method", "traceparent", "Content-Type", "Host"]) {
      await expect(
        client.callTool({ url: stub.url }, { name: "search" }, { headers: { [name]: "x" } }),
      ).rejects.toThrow(TypeError);
    }
  });

  it("encodes a name that is not printable ASCII in Base64", async () => {
    stub.setTools([tool("suche_ä")]);
    const outcome = await client.callTool({ url: stub.url }, { name: "suche_ä" });
    expect(outcome.error).toBeDefined();
    expect(stub.requests.at(-1)?.headers["mcp-name"]).toBe(
      `=?base64?${Buffer.from("suche_ä").toString("base64")}?=`,
    );
    stub.setTools([
      tool("search"),
      tool("streamed", { stream: true, progress: 3 }),
      tool("refusing", { error: { code: -32603, message: "Upstream broke." } }),
      tool("failing", { result: { content: [], isError: true } }),
    ]);
  });

  it("reads an answer on an event stream and relays only progress", async () => {
    const progress: Record<string, unknown>[] = [];
    const outcome = await client.callTool(
      { url: stub.url },
      { name: "streamed", progressToken: "p-1", onProgress: (params) => progress.push(params) },
    );
    expect(outcome.result).toBeDefined();
    expect(progress.map((entry) => entry["progress"])).toEqual([1, 2, 3]);
    expect(progress[0]?.["progressToken"]).toBe("p-1");
  });

  it("passes JSON-RPC errors and tool errors through unchanged", async () => {
    expect(await client.callTool({ url: stub.url }, { name: "refusing" })).toEqual({
      error: { code: -32603, message: "Upstream broke." },
    });
    expect((await client.callTool({ url: stub.url }, { name: "failing" })).result).toEqual({
      content: [],
      isError: true,
    });
    expect((await client.callTool({ url: stub.url }, { name: "unknown" })).error?.code).toBe(-32602);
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
    expect((await failureOf(client.callTool({ url: stub.url }, { name: "slow" }))).code).toBe(
      upstreamErrorCodes.timedOut,
    );
    expect((await failureOf(client.callTool({ url: stub.url }, { name: "slow_stream" }))).code).toBe(
      upstreamErrorCodes.timedOut,
    );
    await settle();
    expect(stub.closedEarly() - before).toBe(2);
    client.close();
  });

  it("caps a server's own limits at the operator's maximum", async () => {
    const client = clientWith({ maxima: { timeoutMs: 100, maxResponseBytes: 128_000 } });
    const failure = await failureOf(
      client.callTool({ url: stub.url, limits: { timeoutMs: 60_000 } }, { name: "slow" }),
    );
    expect(failure).toEqual({ code: upstreamErrorCodes.timedOut, details: { timeoutMs: 100 } });
    await settle();
    client.close();
  });

  it("cancels on the caller's signal", async () => {
    const client = clientWith();
    const controller = new AbortController();
    const before = stub.closedEarly();
    const call = client.callTool(
      { url: stub.url },
      { name: "slow_stream", onProgress: () => controller.abort() },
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
      const failure = await failureOf(client.callTool({ url: stub.url }, { name }));
      expect(failure).toEqual({
        code: upstreamErrorCodes.responseTooLarge,
        details: { maxResponseBytes: 1_000 },
      });
    }
    const roomy = clientWith();
    expect((await roomy.callTool({ url: stub.url }, { name: "compressed" })).result?.["_meta"]).toEqual({
      padding: "x".repeat(5_000),
    });
    client.close();
    roomy.close();
  });

  it("reports an HTTP error without a JSON-RPC answer", async () => {
    const client = clientWith();
    expect(await failureOf(client.callTool({ url: stub.url }, { name: "broken" }))).toEqual({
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
    const client = clientWith({ maxPages: 2 });
    expect((await failureOf(client.listTools({ url: stub.url }))).code).toBe(
      upstreamErrorCodes.protocolError,
    );
    expect(await clientWith({ maxPages: 3 }).listTools({ url: stub.url })).toHaveLength(3);
  });

  it("refuses a list that names a tool twice or lacks an input schema", async () => {
    stub = await startStubMcpServer({ tools: [tool("a"), tool("a")] });
    expect((await failureOf(clientWith().listTools({ url: stub.url }))).code).toBe(
      upstreamErrorCodes.protocolError,
    );
    stub.setTools([{ definition: { name: "b" } }]);
    expect((await failureOf(clientWith().listTools({ url: stub.url }))).code).toBe(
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
    const failure = await failureOf(clientWith().listTools({ url: stub.url }));
    expect(failure).toEqual({
      code: upstreamErrorCodes.unauthorized,
      details: { resourceMetadata: stub.resourceMetadataUrl },
    });
    const metadata = (await (await fetch(stub.resourceMetadataUrl)).json()) as Record<string, unknown>;
    expect(metadata["resource"]).toBe(stub.url);
  });

  it("lists with the credential the caller supplies", async () => {
    const tools = await clientWith().listTools(
      { url: stub.url },
      { headers: { authorization: "Bearer secret" } },
    );
    expect(tools).toHaveLength(1);
  });
});

describe("redirects", () => {
  let stub: StubMcpServer;
  beforeAll(async () => {
    stub = await startStubMcpServer({ tools: [tool("search")] });
  });
  afterEach(() => stub.setRedirect());
  afterAll(() => stub.close());

  it("follows 307 and 308 to the server's own origin", async () => {
    for (const status of [307, 308]) {
      stub.setRedirect({ status, location: "/mcp", count: 3 });
      expect(await clientWith().listTools({ url: stub.url })).toHaveLength(1);
    }
  });

  it("refuses other redirects, other origins and more than 3", async () => {
    const cases = [
      { status: 302, location: "/mcp", count: 1 },
      { status: 307, location: "http://localhost:1/mcp", count: 1 },
      { status: 307, location: "/mcp", count: 4 },
    ];
    for (const redirect of cases) {
      stub.setRedirect(redirect);
      expect((await failureOf(clientWith().listTools({ url: stub.url }))).code).toBe(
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
    const client = clientWith({ guard: () => strictGuard.current() });
    const localhost = stub.url.replace("127.0.0.1", "localhost");
    for (const url of [
      stub.url,
      localhost,
      "http://169.254.169.254/mcp",
      "http://[fd00:ec2::254]/mcp",
      "http://[::ffff:127.0.0.1]:1/mcp",
    ]) {
      expect((await failureOf(client.listTools({ url }))).code).toBe(upstreamErrorCodes.addressForbidden);
    }
    client.close();
  });

  it("refuses the gateway's own infrastructure", async () => {
    const guard = createUpstreamGuard({ protectedHosts: ["10.20.30.40", "localhost"] });
    expect(guard.protectedAddresses()).toEqual([]);
    await guard.current();
    expect(guard.protectedAddresses()).toContain("10.20.30.40");
    const client = clientWith({
      guard: () => guard.current(),
      defaults: { timeoutMs: 200, maxResponseBytes: 1_000 },
    });
    expect((await failureOf(client.listTools({ url: "http://10.20.30.40/mcp" }))).code).toBe(
      upstreamErrorCodes.addressForbidden,
    );
    guard.close();
    client.close();
  });

  it("refuses every call while a protected host was never resolved", async () => {
    const failed: string[] = [];
    const guard = createUpstreamGuard({
      protectedHosts: ["no-such-host.invalid"],
      onResolveFailed: (host) => failed.push(host),
    });
    expect((await failureOf(guard.current())).code).toBe(upstreamErrorCodes.guardUnavailable);
    expect(failed).toEqual(["no-such-host.invalid"]);
    guard.close();
  });

  it("allows protected addresses on loopback only with allowLoopback", async () => {
    const guard = createUpstreamGuard({ protectedHosts: ["127.0.0.1", "10.0.0.7"], allowLoopback: true });
    await guard.current();
    expect(guard.protectedAddresses()).toEqual(["10.0.0.7"]);
    guard.close();
  });

  it("refuses URLs that are not https without the operator's consent, or carry user info", async () => {
    const strict = clientWith({ allowHttp: false });
    expect((await failureOf(strict.listTools({ url: stub.url }))).code).toBe(upstreamErrorCodes.urlRefused);
    expect((await failureOf(strict.listTools({ url: "https://user:pass@mcp.example.com/mcp" }))).code).toBe(
      upstreamErrorCodes.urlRefused,
    );
    expect((await failureOf(strict.listTools({ url: "ftp://mcp.example.com" }))).code).toBe(
      upstreamErrorCodes.urlRefused,
    );
    expect((await failureOf(strict.listTools({ url: "not a url" }))).code).toBe(
      upstreamErrorCodes.urlRefused,
    );
  });

  it("reports a server that does not answer as unreachable", async () => {
    const closed = await startStubMcpServer();
    await closed.close();
    expect((await failureOf(clientWith().listTools({ url: closed.url }))).code).toBe(
      upstreamErrorCodes.unreachable,
    );
  });
});
