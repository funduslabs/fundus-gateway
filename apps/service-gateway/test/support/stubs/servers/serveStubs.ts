/**
 * @file The stub servers of the gateway's features as one container: run by
 * plain Node with this folder copied in, it starts stub MCP
 * servers and stub authorization servers on request and lets the tests read
 * and change them over HTTP on `CONTROL_PORT`. Each server takes a port of
 * `STUB_PORTS` (`<first>-<last>`) and names `http://127.0.0.1:<port>` in
 * its URLs, the address the gateway reaches it at. The port of a closed
 * server is given to a later one, except that of an MCP server that spoke a legacy
 * version. JSON bodies throughout;
 * a server is addressed by the id it was given, and what it recorded stays
 * readable after it closed.
 *
 * - `POST /mcp-servers` with a `StubMcpServerInput`, whose `authorizationServer`
 *   is the id of an authorization server: `{ id, url, resourceMetadataUrl }`
 * - `GET /mcp-servers/<id>/requests`, `GET /mcp-servers/<id>/closed-early`
 * - `PUT /mcp-servers/<id>/tools`, `PUT /mcp-servers/<id>/redirect` (`{ status, location, count }`),
 *   `POST /mcp-servers/<id>/end-sessions`, `PUT /mcp-servers/<id>/legacy` (`{ legacy }`, without one MCP 2026-07-28)
 * - `POST /authorization-servers` with a `StubAuthorizationServerInput`: `{ id, issuer }`
 * - `GET /authorization-servers/<id>/<token-requests|registered-clients|issued-tokens|revoked-subjects>`
 * - `GET /authorization-servers/<id>/subject?token=<token>`: `{ subject }`
 * - `POST /authorization-servers/<id>/clients`, `PUT /authorization-servers/<id>/decision`,
 *   `POST /authorization-servers/<id>/expire-access-tokens`, `POST /authorization-servers/<id>/end-grants`
 *   (`{ subject }` for one person's)
 * - `DELETE /mcp-servers/<id>`, `DELETE /authorization-servers/<id>`: closes it, once
 * - `GET /way-out/calls`, `DELETE /way-out/calls`: every call of the stub way out, which listens on
 *   `WAY_OUT_PORT` from the start (`http://127.0.0.1:<port>`, the gateway's `wayOut.url`)
 * - `POST /get` with `{ url, headers }`: a `GET` from inside the container that does not follow a
 *   redirect, as a person's browser at an authorization server: `{ status, location }`
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { StubAuthorizationServer } from "./interfaces/StubAuthorizationServer.ts";
import type { StubAuthorizationServerInput } from "./interfaces/StubAuthorizationServerInput.ts";
import type { StubLegacy } from "./interfaces/StubLegacy.ts";
import type { StubMcpServer } from "./interfaces/StubMcpServer.ts";
import type { StubMcpServerInput } from "./interfaces/StubMcpServerInput.ts";
import { startStubAuthorizationServer } from "./startStubAuthorizationServer.ts";
import { startStubMcpServer } from "./startStubMcpServer.ts";
import { startStubWayOut } from "./startStubWayOut.ts";

const [first = 0, last = -1] = (process.env["STUB_PORTS"] ?? "").split("-").map(Number);

/** The ports no server holds, the longest free first, so a closed server's port comes back last. */
const freePorts = Array.from({ length: last - first + 1 }, (_, index) => first + index);

/** A started server, the port it holds, whether that port may be given to another server, and whether it closed. */
interface Started<T> {
  readonly server: T;
  readonly port: number;
  isPortReusable: boolean;
  closed: boolean;
}

const wayOutPort = Number(process.env["WAY_OUT_PORT"]);
const wayOut = await startStubWayOut({
  host: "0.0.0.0",
  port: wayOutPort,
  origin: `http://127.0.0.1:${wayOutPort}`,
});

const mcpServers = new Map<number, Started<StubMcpServer>>();
const authorizationServers = new Map<number, Started<StubAuthorizationServer>>();
let lastId = 0;

/** A request the control API cannot serve. Node strips the types only, so no parameter properties. */
class ControlError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Starts a server on a free port, which comes back when the start fails, and when the server closes unless
 * `isPortReusable` is false; fails when every port is held.
 */
async function onFreePort<T>(
  start: (port: number) => Promise<T>,
  isPortReusable = true,
): Promise<Started<T>> {
  const port = freePorts.shift();
  if (port === undefined) throw new ControlError(503, "Every stub port is taken; close a server first.");
  try {
    return { server: await start(port), port, isPortReusable, closed: false };
  } catch (error) {
    freePorts.push(port);
    throw error;
  }
}

/** A started server by id; fails with 404. */
function startedOf<T>(servers: Map<number, Started<T>>, id: number): Started<T> {
  const started = servers.get(id);
  if (started === undefined) throw new ControlError(404, `No server ${id}.`);
  return started;
}

/** Closes a server once and gives its port back, if another server may have it. */
async function close(started: Started<{ close(): Promise<void> }>): Promise<void> {
  if (started.closed) return;
  started.closed = true;
  await started.server.close();
  if (started.isPortReusable) freePorts.push(started.port);
}

/** Answers one control request with its result as JSON, or nothing. */
async function control(method: string, url: URL, body: unknown): Promise<unknown> {
  if (method === "POST" && url.pathname === "/get") {
    const request = body as { url: string; headers: Record<string, string> };
    const answer = await fetch(request.url, { redirect: "manual", headers: request.headers });
    const location = answer.headers.get("location");
    return { status: answer.status, ...(location === null ? {} : { location }) };
  }
  if (method === "GET" && url.pathname === "/way-out/calls") return wayOut.calls;
  if (method === "DELETE" && url.pathname === "/way-out/calls") return wayOut.clearCalls();
  const [kind, idText, action = ""] = url.pathname.split("/").slice(1);
  const id = Number(idText);
  if (kind === "mcp-servers") {
    if (method === "POST" && idText === undefined) {
      const { authorizationServer: authorizationServerId, ...input } = body as Omit<
        StubMcpServerInput,
        "authorizationServer"
      > & { authorizationServer?: number };
      const authorizationServer =
        authorizationServerId === undefined
          ? undefined
          : startedOf(authorizationServers, authorizationServerId).server;
      const started = await onFreePort(
        (port) =>
          startStubMcpServer({
            ...input,
            ...(authorizationServer === undefined ? {} : { authorizationServer }),
            host: "0.0.0.0",
            port,
            origin: `http://127.0.0.1:${port}`,
          }),
        // The gateway remembers that the server at a URL speaks a legacy version (`createEraRouter`), so another
        // server there would first get a request in the old session, and a scenario that counts requests one more.
        input.legacy === undefined,
      );
      mcpServers.set((lastId += 1), started);
      const { server } = started;
      return { id: lastId, url: server.url, resourceMetadataUrl: server.resourceMetadataUrl };
    }
    const started = startedOf(mcpServers, id);
    const { server } = started;
    if (method === "GET" && action === "requests") return server.requests;
    if (method === "GET" && action === "closed-early") return server.closedEarly();
    if (method === "PUT" && action === "tools") return server.setTools(body as never);
    if (method === "PUT" && action === "redirect") return server.setRedirect(body as never);
    if (method === "POST" && action === "end-sessions") return server.endSessions();
    if (method === "PUT" && action === "legacy") {
      started.isPortReusable = false;
      return server.setLegacy((body as { legacy?: StubLegacy }).legacy);
    }
    if (method === "DELETE" && action === "") return close(started);
  }
  if (kind === "authorization-servers") {
    if (method === "POST" && idText === undefined) {
      const started = await onFreePort((port) =>
        startStubAuthorizationServer({
          ...(body as StubAuthorizationServerInput),
          host: "0.0.0.0",
          port,
          origin: `http://127.0.0.1:${port}`,
        }),
      );
      authorizationServers.set((lastId += 1), started);
      return { id: lastId, issuer: started.server.issuer };
    }
    const started = startedOf(authorizationServers, id);
    const { server } = started;
    if (method === "GET") {
      if (action === "token-requests") return server.tokenRequests;
      if (action === "registered-clients") return server.registeredClients();
      if (action === "issued-tokens") return server.issuedTokens();
      if (action === "revoked-subjects") return server.revokedSubjects();
      if (action === "subject")
        return { subject: server.subjectOf(url.searchParams.get("token") ?? "") ?? null };
    }
    if (method === "POST" && action === "clients") return server.addClient(body as never);
    if (method === "PUT" && action === "decision") return server.setDecision(body as never);
    if (method === "POST" && action === "expire-access-tokens") return server.expireAccessTokens();
    if (method === "POST" && action === "end-grants") {
      const subject = (body as { subject?: string } | null)?.subject;
      return subject === undefined ? server.endGrants() : server.endGrantsOf(subject);
    }
    if (method === "DELETE" && action === "") return close(started);
  }
  throw new ControlError(404, `No control operation ${method} ${url.pathname}.`);
}

/** The JSON body of a request; `null` when it has none. */
async function readJson(request: IncomingMessage): Promise<unknown> {
  const parts: Buffer[] = [];
  for await (const chunk of request) parts.push(chunk as Buffer);
  const text = Buffer.concat(parts).toString("utf8");
  return text === "" ? null : (JSON.parse(text) as unknown);
}

/** Writes a result as JSON, or `204` without one. */
function answer(response: ServerResponse, status: number, value: unknown): void {
  if (value === undefined) response.writeHead(204).end();
  else response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://stubs");
  readJson(request)
    .then((body) => control(request.method ?? "GET", url, body))
    .then(
      (value) => answer(response, 200, value),
      (error: unknown) =>
        answer(response, error instanceof ControlError ? error.status : 500, { error: String(error) }),
    );
}).listen(Number(process.env["CONTROL_PORT"]), "0.0.0.0");
