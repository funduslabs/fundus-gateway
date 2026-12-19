import type { CookieJar } from "../CookieJar.ts";

/** A request of `sendRequest`; redirects are never followed. */
export interface IHttpRequest {
  /** The HTTP method; `GET` when absent. */
  readonly method?: string;
  /** The absolute URL; only the bundle's origin is sent to. */
  readonly url: string;
  /** The request headers by name. */
  readonly headers?: Readonly<Record<string, string>>;
  /** The body, already serialized. */
  readonly body?: string;
  /** Sends its cookies and keeps the ones the response sets: one browser. */
  readonly jar?: CookieJar;
}
