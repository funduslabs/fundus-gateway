import {
  createServer,
  type IncomingHttpHeaders,
  request as httpRequest,
  type ServerResponse,
} from "node:http";
import { request as httpsRequest } from "node:https";
import type { AddressInfo } from "node:net";
import type { StubWayOut } from "./interfaces/StubWayOut.ts";
import type { StubWayOutCall } from "./interfaces/StubWayOutCall.ts";
import type { StubWayOutInput } from "./interfaces/StubWayOutInput.ts";

/** The header that names the URL of a call. */
const URL_HEADER = "x-fundus-url";

/** The header that marks an answer of the way out itself with its error code. */
const ERROR_HEADER = "x-fundus-way-out-error";

/** The metadata addresses of cloud providers, which the stub refuses like the real way out. */
const METADATA_HOSTS = /^(169\.254\.\d{1,3}\.\d{1,3}|\[fd00:ec2::254\])$/u;

/** A host the stub refuses as blocked, like the real way out the address of a deleted connector. */
const BLOCKED_HOST = "blocked.example.com";

/** Headers that are not passed on: those of one connection and those of the way out itself. */
const HELD_BACK = new Set([
  "connection",
  "keep-alive",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  URL_HEADER,
]);

/**
 * A stub of the way out of `service-proxy` (policy § 9.5 (6)) for the
 * features of the gateway, which cannot run the platform's proxy: it
 * passes every call on to the URL of `X-Fundus-Url`, streamed both ways,
 * with the service's headers but its own, and follows no redirect. It
 * accepts only a JWT in `Proxy-Authorization` whose `aud` is `proxy`
 * and that names a `tenantId` (`401` `unauthenticated`), without checking
 * its signature, refuses the metadata addresses of cloud providers (`502`
 * `outbound_address_forbidden`), the host `blocked.example.com` (`502`
 * `outbound_address_blocked`) and a target it cannot reach (`502`
 * `bad_gateway`), each marked with `X-Fundus-Way-Out-Error` as the real
 * one does. Loopback is reached: the stub servers are there. It records
 * every call with its tenant. Imports nothing but Node's own modules.
 */
export async function startStubWayOut(input: StubWayOutInput = {}): Promise<StubWayOut> {
  const calls: StubWayOutCall[] = [];
  const server = createServer((request, response) => {
    const method = request.method ?? "GET";
    const target = URL.parse(String(request.headers[URL_HEADER] ?? ""));
    const tenantId = tenantOf(request.headers["proxy-authorization"]);
    const refuse = (status: number, code: string, detail: string): void => {
      calls.push({
        method,
        url: target?.href ?? "",
        ...(tenantId === undefined ? {} : { tenantId }),
        refused: code,
      });
      request.resume();
      refusal(response, status, code, detail);
    };
    if (tenantId === undefined) return refuse(401, "unauthenticated", "A JWT for the gateway is needed.");
    if (target === null || (target.protocol !== "http:" && target.protocol !== "https:")) {
      return refuse(400, "invalid_request", `${URL_HEADER} must hold an http: or https: URL.`);
    }
    if (METADATA_HOSTS.test(target.hostname)) {
      return refuse(
        502,
        "outbound_address_forbidden",
        `The address of ${target.hostname} must not be reached.`,
      );
    }
    if (target.hostname === BLOCKED_HOST) {
      return refuse(502, "outbound_address_blocked", `Calls to ${target.origin} are blocked.`);
    }
    calls.push({ method, url: target.href, tenantId });
    const outgoing = (target.protocol === "https:" ? httpsRequest : httpRequest)(target, {
      method,
      headers: passedOn(request.headers),
      agent: false,
    });
    outgoing.once("response", (answer) => {
      response.writeHead(answer.statusCode ?? 502, passedOn(answer.headers));
      answer.pipe(response);
      answer.once("error", () => response.destroy());
    });
    outgoing.once("error", () => {
      if (response.headersSent) response.destroy();
      else refusal(response, 502, "bad_gateway", `${target.host} cannot be reached.`);
    });
    // The service ended the call: the target's connection ends with it.
    response.once("close", () => {
      if (!response.writableFinished) outgoing.destroy();
    });
    request.pipe(outgoing);
  });
  await new Promise<void>((resolve) => server.listen(input.port ?? 0, input.host ?? "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: input.origin ?? `http://${input.host ?? "127.0.0.1"}:${port}`,
    calls,
    clearCalls: () => {
      calls.length = 0;
    },
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** The `tenantId` of a bearer JWT for the gateway; `undefined` for anything else. */
function tenantOf(header: string | undefined): string | undefined {
  const payload = /^Bearer [^.]+\.([^.]+)\.[^.]*$/u.exec(header ?? "")?.[1];
  if (payload === undefined) return undefined;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
    return claims["aud"] === "proxy" && typeof claims["tenantId"] === "string"
      ? claims["tenantId"]
      : undefined;
  } catch {
    return undefined;
  }
}

/** The headers without the ones that are not passed on. */
function passedOn(headers: IncomingHttpHeaders): IncomingHttpHeaders {
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !HELD_BACK.has(name)));
}

/** An answer of the way out itself, a JSON:API error document. */
function refusal(response: ServerResponse, status: number, code: string, detail: string): void {
  response
    .writeHead(status, { "content-type": "application/vnd.api+json", [ERROR_HEADER]: code })
    .end(JSON.stringify({ errors: [{ status: String(status), code, detail }] }));
}
