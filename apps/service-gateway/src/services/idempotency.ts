import { runIdempotentRequest, toHttpError } from "@fundusstack/server-sdk/http";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "./readApplicationContext.ts";
import { readCaller } from "./readCaller.ts";

/**
 * `Idempotency-Key` of a creating `POST` (conventions, "HTTP APIs"): comes
 * after `authenticatedOperation(...)`, whose caller scopes the key to the
 * tenant and principal, and before `operationResponses(...)`, so the stored
 * response is the written one. Records live in Valkey, shared by every
 * replica, for `durations.idempotencyRetention`. `scopeHeader` (`If-Match`
 * of a confirmed command) joins the scope, so only a retry with the same
 * value replays the stored response.
 *
 * @param input - The optional name of the header that joins the scope.
 * @returns The route middleware.
 */
export function idempotency(input: { readonly scopeHeader?: string } = {}): Middleware {
  return async (event, next) => {
    const caller = readCaller(event);
    if (!caller.isOk) return toHttpError(caller.error);
    const scope = `${caller.value.tenantId}:${caller.value.principal.id}`;
    const result = await runIdempotentRequest(event, next, {
      scopeOf: () =>
        input.scopeHeader === undefined
          ? scope
          : `${scope}:${event.req.headers.get(input.scopeHeader) ?? ""}`,
      retentionOf: () => readApplicationContext(event).config.durations.idempotencyRetention,
      storeOf: () => readApplicationContext(event).idempotencyStore,
    });
    if (!result.isOk) return toHttpError(result.error);
    return result.value;
  };
}
