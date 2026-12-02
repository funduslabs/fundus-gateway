import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { FundusError } from "@funduslabs/core";
import createClient from "openapi-fetch";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTransportFetch } from "./http/createTransportFetch.ts";
import { filterQuery } from "./http/filterQuery.ts";
import { jsonApiAccept } from "./http/jsonApiAccept.ts";
import { listOperations } from "./http/listOperations.ts";
import { listQuery } from "./http/listQuery.ts";
import { readResourcePage } from "./http/readResourcePage.ts";
import { signalOption } from "./http/signalOption.ts";
import { toResource } from "./http/toResource.ts";
import {
  bearerToken,
  createMcpGatewayClient,
  type ListInput,
  type ListOperations,
  moduleFetch,
} from "./index.ts";

/** A request the stub gateway received. */
interface StubRequest {
  readonly method: string;
  readonly url: URL;
  readonly headers: IncomingMessage["headers"];
}

/** What the stub gateway answers. */
interface StubAnswer {
  readonly status: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

/** The local HTTP stub of the tenant origin (platform proxy and gateway) a test talks to. */
interface StubGateway {
  /** `http://127.0.0.1:<port>`. */
  readonly url: string;
  /** Every request, in order. */
  readonly requests: StubRequest[];
  /** Answers the requests to one path. */
  readonly answer: (path: string, handler: (request: StubRequest) => StubAnswer) => void;
}

/** The paths under test. */
const ME = "/api/mcp-gateway/v1/me";
const SERVERS = "/api/mcp-gateway/v1/servers";

/** A `callers` document as the gateway answers `GET /v1/me`. */
const CALLER_DOCUMENT = {
  data: {
    type: "callers",
    id: "usr_1",
    attributes: { tenantId: "ten_A1", principalType: "user", actingClientId: null },
  },
};

/** Starts a local HTTP stub and returns it with its server. */
async function startStub(): Promise<{ stub: StubGateway; server: Server }> {
  const handlers = new Map<string, (request: StubRequest) => StubAnswer>();
  const requests: StubRequest[] = [];
  const server = createServer((incoming: IncomingMessage, outgoing: ServerResponse) => {
    const request: StubRequest = {
      method: incoming.method ?? "GET",
      url: new URL(incoming.url ?? "/", "http://stub"),
      headers: incoming.headers,
    };
    requests.push(request);
    const answer = handlers.get(request.url.pathname)?.(request) ?? { status: 404 };
    outgoing.writeHead(answer.status, { "content-type": "application/vnd.api+json", ...answer.headers });
    outgoing.end(
      typeof answer.body === "string" || answer.body === undefined
        ? answer.body
        : JSON.stringify(answer.body),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { stub: { url, requests, answer: (path, handler) => handlers.set(path, handler) }, server };
}

/** The tenant origin under test. */
let gateway: StubGateway;
/** Another origin, where a followed redirect would arrive. */
let destination: StubGateway;
let servers: Server[];

beforeEach(async () => {
  const started = [await startStub(), await startStub()];
  [gateway, destination] = started.map(({ stub }) => stub) as [StubGateway, StubGateway];
  servers = started.map(({ server }) => server);
});

afterEach(async () => {
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
});

/** The error a promise rejects with. */
async function rejectionOf(promise: Promise<unknown>): Promise<FundusError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof FundusError) return error;
    throw error;
  }
  throw new Error("The promise resolved.");
}

describe("createMcpGatewayClient with a bearer token", () => {
  it("reads the caller through the platform proxy's path with the token", async () => {
    gateway.answer(ME, () => ({ status: 200, body: CALLER_DOCUMENT }));
    const client = createMcpGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fpat_secret") });

    const caller = await client.me.get();

    expect(caller).toEqual({ id: "usr_1", tenantId: "ten_A1", principalType: "user", actingClientId: null });
    const [request] = gateway.requests;
    expect(request?.method).toBe("GET");
    expect(request?.url.pathname).toBe(ME);
    expect(request?.headers.authorization).toBe("Bearer fpat_secret");
    expect(request?.headers.accept).toBe("application/vnd.api+json");
  });

  it("sends the token without the browser's cookies, so only the token authenticates", async () => {
    const sent: Request[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: "https://acme.example.com",
      transport: bearerToken("fpat_secret"),
      fetch: async (request) => {
        sent.push(request);
        return Response.json(CALLER_DOCUMENT);
      },
    });

    await client.me.get();

    expect(sent[0]?.credentials).toBe("omit");
    expect(sent[0]?.redirect).toBe("error");
    expect(sent[0]?.headers.get("authorization")).toBe("Bearer fpat_secret");
  });

  it("reads a token function before every request", async () => {
    gateway.answer(ME, () => ({ status: 200, body: CALLER_DOCUMENT }));
    const tokens = ["fpat_one", "fpat_two"];
    const client = createMcpGatewayClient({
      tenantUrl: gateway.url,
      transport: bearerToken(async () => tokens.shift() ?? ""),
    });

    await client.me.get();
    await client.me.get();

    expect(gateway.requests.map((request) => request.headers.authorization)).toEqual([
      "Bearer fpat_one",
      "Bearer fpat_two",
    ]);
  });

  it("refuses a token that cannot stand in a header before anything is sent", async () => {
    const client = createMcpGatewayClient({
      tenantUrl: gateway.url,
      transport: bearerToken(() => "fpat_one\r\nx-injected: yes"),
    });

    const error = await rejectionOf(client.me.get());

    expect(error.code).toBe("unauthenticated");
    expect(gateway.requests).toHaveLength(0);
    expect(() => bearerToken("")).toThrow(FundusError);
  });

  it("maps a JSON:API error document to FundusError with every error and Retry-After", async () => {
    gateway.answer(ME, () => ({
      status: 429,
      headers: { "retry-after": "7" },
      body: {
        errors: [
          { status: "429", code: "rate_limited", title: "Too many requests", detail: "Slow down." },
          { code: "rate_limited", source: { header: "Authorization" } },
        ],
      },
    }));
    const client = createMcpGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fpat_secret") });

    const error = await rejectionOf(client.me.get());

    expect(error.code).toBe("rate_limited");
    expect(error.status).toBe(429);
    expect(error.message).toBe("Slow down.");
    expect(error.details).toEqual({
      errors: [
        { code: "rate_limited", detail: "Slow down." },
        { code: "rate_limited", source: { header: "Authorization" } },
      ],
      retryAfter: 7,
    });
  });

  it("maps an error answer without a document by its status", async () => {
    gateway.answer(ME, () => ({ status: 401, body: "" }));
    const client = createMcpGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fpat_secret") });

    const error = await rejectionOf(client.me.get());

    expect(error.code).toBe("unauthenticated");
    expect(error.status).toBe(401);
  });

  it("refuses a success answer that is not the documented body", async () => {
    const client = createMcpGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fpat_secret") });
    gateway.answer(ME, () => ({ status: 200, body: { data: { ...CALLER_DOCUMENT.data, type: "users" } } }));
    const wrongType = await rejectionOf(client.me.get());
    gateway.answer(ME, () => ({ status: 200, body: { data: { ...CALLER_DOCUMENT.data, attributes: {} } } }));
    const noAttributes = await rejectionOf(client.me.get());
    gateway.answer(ME, () => ({
      status: 200,
      body: {
        data: {
          ...CALLER_DOCUMENT.data,
          attributes: { ...CALLER_DOCUMENT.data.attributes, principalType: "admin" },
        },
      },
    }));
    const wrongPrincipalType = await rejectionOf(client.me.get());
    gateway.answer(ME, () => ({ status: 200, body: "<html>proxy</html>" }));
    const notJson = await rejectionOf(client.me.get());

    expect([wrongType.code, wrongType.status]).toEqual(["internal", 502]);
    expect([notJson.code, notJson.status]).toEqual(["internal", 502]);
    expect([noAttributes.code, wrongPrincipalType.code]).toEqual(["internal", "internal"]);
  });

  it.each([
    ["another origin", (): string => `${destination.url}/steal`],
    ["the same origin", (): string => "/api/mcp-gateway/v1/elsewhere"],
  ])("does not follow a redirect to %s, which would carry the token along", async (_, location) => {
    gateway.answer(ME, () => ({ status: 302, headers: { location: location() } }));
    const client = createMcpGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fpat_secret") });

    const error = await rejectionOf(client.me.get());

    expect([error.code, error.status]).toEqual(["unavailable", 503]);
    expect(gateway.requests.map((request) => request.url.pathname)).toEqual([ME]);
    expect(destination.requests).toHaveLength(0);
  });

  it("fails with unavailable when the tenant origin cannot be reached", async () => {
    const client = createMcpGatewayClient({
      tenantUrl: "http://127.0.0.1:1",
      transport: bearerToken("fpat_secret"),
    });

    const error = await rejectionOf(client.me.get());

    expect([error.code, error.status]).toEqual(["unavailable", 503]);
  });

  it("aborts a request with its signal", async () => {
    gateway.answer(ME, () => ({ status: 200, body: CALLER_DOCUMENT }));
    const client = createMcpGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fpat_secret") });

    await expect(client.me.get({ signal: AbortSignal.abort() })).rejects.toThrow(/abort/iu);
  });

  it.each([
    ["a path", "https://acme.example.com/api"],
    ["a query", "https://acme.example.com/?x=1"],
    ["user info", "https://user:pass@acme.example.com"],
    ["no URL", "acme.example.com"],
    ["another scheme", "ftp://acme.example.com"],
    ["plain HTTP to another host", "http://acme.example.com"],
  ])("refuses a tenant URL with %s", (_, tenantUrl) => {
    expect(() => createMcpGatewayClient({ tenantUrl, transport: bearerToken("fpat_secret") })).toThrow(
      expect.objectContaining({ code: "bad_request" }),
    );
  });

  it("does not repeat a refused tenant URL, which may hold a secret", () => {
    let message = "";
    try {
      createMcpGatewayClient({
        tenantUrl: "https://user:hunter2@acme.example.com/?token=abc",
        transport: bearerToken("fpat_secret"),
      });
    } catch (error) {
      message = String(error);
    }

    expect(message).not.toMatch(/hunter2|token=abc/u);
  });

  it("refuses a request for another origin than the client's", async () => {
    const send = createTransportFetch({ origin: gateway.url, transport: bearerToken("fpat_secret") });

    const error = await rejectionOf(send(new Request("https://elsewhere.example/api/mcp-gateway/v1/me")));

    expect(error.code).toBe("forbidden");
    expect(gateway.requests).toHaveLength(0);
  });
});

describe("createMcpGatewayClient with moduleFetch", () => {
  it("sends requests through the module's fetch without a token", async () => {
    const sent: Request[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: "https://acme.example.com",
      transport: moduleFetch(async (request) => {
        sent.push(request);
        return Response.json(CALLER_DOCUMENT);
      }),
    });

    const caller = await client.me.get();

    expect(caller.id).toBe("usr_1");
    expect(sent[0]?.url).toBe("https://acme.example.com/api/mcp-gateway/v1/me");
    expect(sent[0]?.headers.has("authorization")).toBe(false);
    expect(sent[0]?.redirect).toBe("error");
  });

  it("keeps a FundusError the module's fetch throws, also one of another copy of core", async () => {
    const foreign = Object.assign(new Error("Not permitted."), {
      name: "FundusError",
      code: "forbidden",
      status: 403,
      details: { errors: [{ code: "forbidden" }] },
    });
    const client = createMcpGatewayClient({
      tenantUrl: "https://acme.example.com",
      transport: moduleFetch(async () => {
        throw foreign;
      }),
    });

    const error = await rejectionOf(client.me.get());

    expect(error).toMatchObject({
      code: "forbidden",
      status: 403,
      details: { errors: [{ code: "forbidden" }] },
    });
  });
});

/** An untyped client of the stub: the baseline contract has no list operation yet. */
function serversResource(): ListOperations<ListInput<{ status?: string[] }>, { id: string; name: string }> {
  const api = createClient({
    baseUrl: `${gateway.url}/api/mcp-gateway`,
    fetch: createTransportFetch({ origin: gateway.url, transport: bearerToken("fpat_secret") }),
  });
  const operation = "GET /v1/servers";
  return listOperations((input: ListInput<{ status?: string[] }> | undefined, after, signal) =>
    readResourcePage(
      () =>
        api.GET(
          "/v1/servers" as never,
          {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          } as never,
        ),
      operation,
      (value) => toResource<{ id: string; name: string }>(value, { operation, type: "servers" }),
    ),
  );
}

/** Reads every item of a list. */
async function readAll<TItem>(items: AsyncIterable<TItem>): Promise<TItem[]> {
  const all: TItem[] = [];
  for await (const item of items) all.push(item);
  return all;
}

describe("lists", () => {
  it("iterates over every page and sends filter, sort and page size", async () => {
    gateway.answer(SERVERS, (request) =>
      request.url.searchParams.get("page[after]") === "c2"
        ? {
            status: 200,
            body: { data: [{ type: "servers", id: "srv_2", attributes: { name: "b" } }], links: {} },
          }
        : {
            status: 200,
            body: {
              data: [{ type: "servers", id: "srv_1", attributes: { name: "a" } }],
              links: { next: `${SERVERS}?page%5Bafter%5D=c2` },
            },
          },
    );

    const items = await readAll(
      serversResource().list({ filter: { status: ["active", "blocked"] }, sort: "-name", pageSize: 1 }),
    );

    expect(items).toEqual([
      { id: "srv_1", name: "a" },
      { id: "srv_2", name: "b" },
    ]);
    expect(gateway.requests[0]?.url.searchParams.get("filter[status]")).toBe("active,blocked");
    expect(gateway.requests[0]?.url.searchParams.get("sort")).toBe("-name");
    expect(gateway.requests[0]?.url.searchParams.get("page[size]")).toBe("1");
    expect(gateway.requests[1]?.url.searchParams.get("page[after]")).toBe("c2");
  });

  it("reads one page and returns the cursor of the next", async () => {
    gateway.answer(SERVERS, () => ({
      status: 200,
      body: {
        data: [],
        links: { next: "https://acme.example.com/api/mcp-gateway/v1/servers?page%5Bafter%5D=c9" },
      },
    }));

    const page = await serversResource().page({ after: "c8" });

    expect(page).toEqual({ items: [], after: "c9" });
    expect(gateway.requests[0]?.url.searchParams.get("page[after]")).toBe("c8");
  });

  it("fails on a cursor the gateway already gave, instead of looping", async () => {
    gateway.answer(SERVERS, () => ({
      status: 200,
      body: { data: [], links: { next: `${SERVERS}?page%5Bafter%5D=c1` } },
    }));

    await expect(readAll(serversResource().list())).rejects.toMatchObject({ code: "internal", status: 502 });
    expect(gateway.requests).toHaveLength(2);
  });

  it("fails on a next link without exactly one cursor", async () => {
    gateway.answer(SERVERS, () => ({ status: 200, body: { data: [], links: { next: SERVERS } } }));

    await expect(serversResource().page()).rejects.toMatchObject({ code: "internal", status: 502 });
  });

  it("refuses filters that would change their meaning before anything is sent", () => {
    expect(filterQuery({ status: ["active"], owner: [null], search: "srv" })).toEqual({
      "filter[status]": "active",
      "filter[owner]": "null",
      "filter[search]": "srv",
    });
    for (const filter of [
      { status: [] },
      { status: [""] },
      { status: ["a,b"] },
      { search: " " },
      { "a]": ["x"] },
    ]) {
      expect(() => filterQuery(filter)).toThrow(expect.objectContaining({ code: "bad_request" }));
    }
  });
});
