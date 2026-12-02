import { createProductAuthenticationMiddleware, describeOperation } from "@funduslabs/server";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "../../readApplicationContext.ts";

/**
 * The route middleware every operation under `/v1` and `/mcp` starts with,
 * in the order of ADR G-0013 §2.4: `describeOperation` (operationId and
 * error format, so every later error is written right), then the product
 * authentication: only a platform JWT for the audience `mcp-gateway` from
 * the configured platform is accepted (`401` `unauthenticated` otherwise,
 * `503` `platform_unavailable` while the platform's keys cannot be read).
 * The gateway has no host-dependent servers (the tenant is the JWT's) and
 * no rate limits of its own (the platform proxy has them). A creating
 * `POST` appends `idempotency()`; every route ends with
 * `operationResponses(...)`.
 */
export function authenticatedOperation(operationId: string): Middleware[] {
  return [
    describeOperation({ operationId }),
    createProductAuthenticationMiddleware({
      verifierOf: (event) => readApplicationContext(event).verifyPlatformJwt,
    }),
  ];
}
