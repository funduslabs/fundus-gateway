import type { IHttpExchange } from "@fundusstack/testing-sdk/steps";

/** Request headers that carry a credential. */
const CREDENTIAL_HEADERS = new Set(["authorization", "cookie"]);

/**
 * A copy of an exchange whose credential headers are replaced by
 * `[redacted]`, so the report of a failed scenario never prints a token.
 */
export function withoutCredentials(exchange: IHttpExchange): IHttpExchange {
  const headers = Object.fromEntries(
    Object.entries(exchange.request.headers).map(([name, value]) => [
      name,
      CREDENTIAL_HEADERS.has(name) ? "[redacted]" : value,
    ]),
  );
  return { ...exchange, request: { ...exchange.request, headers } };
}
