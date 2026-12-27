import { randomInt } from "node:crypto";
import { type IReceivedResponse, sendHttpRequest } from "@fundusstack/testing-sdk/steps";

/** The methods a browser sends without `Origin`. */
const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

/** A request of a session (`PlatformSession.send`). */
export interface PlatformRequest {
  /** The tenant's or the base domain's host with its port, sent as `Host`. */
  readonly host: string;
  readonly method: string;
  readonly path: string;
  readonly headers?: Readonly<Record<string, string>>;
  /** A JSON:API document; sent as `application/vnd.api+json` unless `headers` name another type. */
  readonly body?: string;
}

/**
 * A browser of the real platform: the cookies it was given, per host, and a
 * client address of its own (`X-Forwarded-For`, which `service-gateway`
 * trusts from the run's networks), so that the platform's limits per
 * address apply to it alone. Every request goes to `service-gateway` on
 * 127.0.0.1 and names its tenant in `Host`; one with a cookie and a method
 * that changes something carries the `Origin` a browser sends. That
 * origin is HTTPS, as behind the TLS termination of an installation: the
 * platform takes HTTP origins only for loopback names (`isOriginOfHost`).
 */
export class PlatformSession {
  /** The cookies per host, by name. */
  private readonly cookies = new Map<string, Map<string, string>>();
  /** The client address of the session. */
  readonly clientAddress = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

  /** The port of `service-gateway` on 127.0.0.1. */
  private readonly port: number;

  constructor(port: number) {
    this.port = port;
  }

  /** The `Cookie` header of the session for a host, if it holds any cookie there. */
  cookieOf(host: string): string | undefined {
    const cookies = this.cookies.get(host);
    if (cookies === undefined || cookies.size === 0) return undefined;
    return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  /** The headers that make a request one of this session: the client address, cookies and `Origin`. */
  headersOf(host: string, method: string): Record<string, string> {
    const cookie = this.cookieOf(host);
    return {
      "x-forwarded-for": this.clientAddress,
      // As the proxy that ends TLS in front of service-gateway forwards it.
      "x-forwarded-proto": "https",
      ...(cookie === undefined ? {} : { cookie }),
      ...(cookie !== undefined && !SAFE_METHODS.has(method) ? { origin: `https://${host}` } : {}),
    };
  }

  /** Sends a request of the session and keeps the cookies of its answer. */
  async send(request: PlatformRequest): Promise<IReceivedResponse> {
    const response = await sendHttpRequest({
      port: this.port,
      host: request.host,
      method: request.method,
      path: request.path,
      headers: {
        accept: "application/vnd.api+json",
        ...(request.body === undefined ? {} : { "content-type": "application/vnd.api+json" }),
        ...this.headersOf(request.host, request.method),
        ...request.headers,
      },
      ...(request.body === undefined ? {} : { body: request.body }),
    });
    this.keep(request.host, response.cookies);
    return response;
  }

  /** Sends a request and fails unless it is answered with `status`; returns the answer's JSON. */
  async expect<T>(request: PlatformRequest & { readonly status: number }): Promise<T> {
    const response = await this.send(request);
    if (response.status !== request.status) {
      throw new Error(
        `${request.method} ${request.host}${request.path} answered ${response.status}, not ${request.status}: ${response.text}`,
      );
    }
    return response.json as T;
  }

  /** Keeps the cookies of `Set-Cookie`; an expired one is dropped. */
  private keep(host: string, setCookies: readonly string[]): void {
    const cookies = this.cookies.get(host) ?? new Map<string, string>();
    for (const setCookie of setCookies) {
      const [pair = ""] = setCookie.split(";");
      const separator = pair.indexOf("=");
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      if (value === "" || /max-age=0\b/iu.test(setCookie)) cookies.delete(name);
      else cookies.set(name, value);
    }
    this.cookies.set(host, cookies);
  }
}
