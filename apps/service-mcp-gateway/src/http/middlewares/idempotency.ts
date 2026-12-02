import { createIdempotencyRouteMiddleware, readPlatformCaller } from "@funduslabs/server";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "../../readApplicationContext.ts";

/**
 * `Idempotency-Key` of a creating `POST` (conventions, "HTTP APIs"): comes
 * after `authenticatedOperation(...)`, whose caller scopes the key to the
 * tenant and principal, and before `operationResponses(...)`, so the stored
 * response is the written one. Records live in Valkey, shared by every
 * replica, for `durations.idempotencyRetention`. `scopeHeader` (`If-Match`
 * of a confirmed command) joins the scope, so only a retry with the same
 * value replays the stored response.
 */
export function idempotency(input: { readonly scopeHeader?: string } = {}): Middleware {
  return createIdempotencyRouteMiddleware({
    scopeOf: (event) => {
      const caller = readPlatformCaller(event);
      const scope = `${caller.tenantId}:${caller.principal.id}`;
      return input.scopeHeader === undefined
        ? scope
        : `${scope}:${event.req.headers.get(input.scopeHeader) ?? ""}`;
    },
    retentionOf: (event) => readApplicationContext(event).config.durations.idempotencyRetention,
    storeOf: (event) => readApplicationContext(event).idempotencyStore,
  });
}
