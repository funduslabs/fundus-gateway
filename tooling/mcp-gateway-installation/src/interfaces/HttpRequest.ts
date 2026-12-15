import type { CookieJar } from "../CookieJar.ts";

/** A request of `sendRequest`; redirects are never followed. */
export interface HttpRequest {
  readonly method?: string;
  readonly url: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
  /** Sends its cookies and keeps the ones the response sets: one browser. */
  readonly jar?: CookieJar;
}
