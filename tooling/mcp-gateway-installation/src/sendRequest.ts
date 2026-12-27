import { lookup as dnsLookup } from "node:dns";
import { request } from "node:http";
import type { LookupFunction } from "node:net";
import { attempt, err, type IResult } from "@fundusstack/platform-sdk/core";
import { environment } from "./environment.ts";
import { installationError } from "./installationError.ts";
import type { IHttpRequest } from "./interfaces/IHttpRequest.ts";
import type { IHttpResponse } from "./interfaces/IHttpResponse.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";

/**
 * The address of `*.localhost`: the loopback address, as browsers resolve
 * it, or `INSTALLATION_LOCALHOST_ADDRESS` (the proxy's fixed address
 * `10.89.250.10` from inside the bundle's network `fundus`).
 */
const localhostAddress = process.env["INSTALLATION_LOCALHOST_ADDRESS"] ?? "127.0.0.1";

/**
 * Resolves `*.localhost` to `localhostAddress` (the bundle's address is
 * `http://fundus.localhost:3000`), and every other name as usual.
 */
const lookup: LookupFunction = (hostname, options, callback) => {
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    if (options.all === true) callback(null, [{ address: localhostAddress, family: 4 }]);
    else callback(null, localhostAddress, 4);
    return;
  }
  dnsLookup(hostname, options, callback);
};

/** Methods a browser sends without `Origin`, which the platform's gateway checks only on writes. */
const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Sends one HTTP request to the bundle, and only there, and reads the
 * whole response. A browser's write (a request with a `CookieJar` and
 * another method than `GET`, `HEAD` or `OPTIONS`) carries the page's
 * `Origin`, the bundle's, as the platform's gateway requires of every write
 * with a session cookie.
 * Redirects are returned, never followed, so the caller sees every hop of
 * the OAuth flow as a client and its browser would.
 *
 * @param input - The method, the URL at the bundle's origin, the headers, the body and the browser's cookies.
 * @returns The response, read in full, or why it was not sent or could not be reached.
 */
export async function sendRequest(input: IHttpRequest): Promise<IResult<IHttpResponse, IInstallationError>> {
  const url = new URL(input.url);
  // Cookies, codes, verifiers and tokens go to the bundle only, wherever a server's metadata points.
  if (url.origin !== new URL(environment.baseUrl).origin) {
    return err(installationError(`${url.origin} is not the bundle's origin; the request was not sent.`));
  }
  const sent = await attempt(() => exchange(url, input));
  return sent.isOk
    ? sent
    : err(installationError(`${url.origin}${url.pathname} could not be reached.`, sent.error));
}

/** Sends the request over `node:http`; rejects when the connection fails. */
function exchange(url: URL, input: IHttpRequest): Promise<IHttpResponse> {
  const headers: Record<string, string> = { ...input.headers };
  const cookie = input.jar?.header();
  if (cookie !== undefined) headers["cookie"] = cookie;
  if (input.jar !== undefined && !SAFE_METHODS.has(input.method ?? "GET")) headers["origin"] = url.origin;
  if (input.body !== undefined) headers["content-length"] = String(Buffer.byteLength(input.body));
  return new Promise((resolve, reject) => {
    const outgoing = request(
      {
        method: input.method ?? "GET",
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        headers,
        lookup,
      },
      (incoming) => {
        const chunks: Buffer[] = [];
        incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
        incoming.on("error", reject);
        incoming.on("end", () => {
          input.jar?.store(incoming.headers["set-cookie"] ?? []);
          const flat: Record<string, string> = {};
          for (const [name, value] of Object.entries(incoming.headers)) {
            if (value !== undefined && name !== "set-cookie")
              flat[name] = Array.isArray(value) ? value.join(", ") : value;
          }
          resolve({
            status: incoming.statusCode ?? 0,
            headers: flat,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    outgoing.on("error", reject);
    outgoing.end(input.body);
  });
}
