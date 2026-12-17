import { runIdempotentRequest, toHttpError } from "@fundusstack/server";
import type { H3Event } from "nitro";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "../../readApplicationContext.ts";
import { readCaller } from "./authenticatedOperation.ts";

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
  const idempotent = {
    scopeOf: (event: H3Event) => {
      const caller = readCaller(event);
      const scope = `${caller.tenantId}:${caller.principal.id}`;
      return input.scopeHeader === undefined
        ? scope
        : `${scope}:${event.req.headers.get(input.scopeHeader) ?? ""}`;
    },
    retentionOf: (event: H3Event) => readApplicationContext(event).config.durations.idempotencyRetention,
    storeOf: (event: H3Event) => readApplicationContext(event).idempotencyStore,
  };
  return async (event, next) => {
    const result = await runIdempotentRequest(event, next, idempotent);
    if (!result.isOk) return toHttpError(result.error);
    return result.value;
  };
}
