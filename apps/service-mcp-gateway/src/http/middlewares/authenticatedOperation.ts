import { err, type IResult, type LogFields, ok } from "@fundusstack/core";
import {
  authenticateProductRequest,
  describeOperation,
  readBearerToken,
  readRequestFields,
  type RequestError,
  toHttpError,
} from "@fundusstack/server";
import type { H3Event } from "nitro";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "../../readApplicationContext.ts";
import { callerOf } from "../../shared/callers/callerOf.ts";
import { verifierOfOrigin } from "../../shared/http/tenantIssuers.ts";
import { tenantOriginOf } from "../../shared/http/tenantOriginOf.ts";
import type { Caller } from "../../shared/interfaces/Caller.ts";
import { setRequestLogger } from "../requestLogger.ts";

/** Where `authenticateCaller` keeps the caller of the request. */
const callerKey = "mcpGatewayCaller";

/**
 * The product authentication of `@fundusstack/server`, whose request logger
 * then adds `sub`, `tenantId` and, for a client acting for the principal,
 * `act` to every entry. A refused JWT is a `401`, which is not logged.
 */
const authenticateCaller: Middleware = async (event, next) => {
  const verified = await authenticateProductRequest(event, {
    verifierOf: (request) =>
      verifierOfOrigin(
        readApplicationContext(request).verifyPlatformJwt,
        tenantOriginOf(request.req.headers),
      ),
  });
  if (!verified.isOk) return toHttpError(verified.error);
  const caller = callerOf(verified.value, readBearerToken(event.req) ?? "");
  event.context[callerKey] = caller;
  const fields = readRequestFields(event);
  if (!fields.isOk) return toHttpError(fields.error);
  setRequestLogger(event, fields.value.logger.child(callerFieldsOf(caller)));
  return next();
};

/** The fields of the caller every log entry of an authenticated request carries. */
function callerFieldsOf(caller: Caller): LogFields {
  return {
    sub: caller.principal.id,
    tenantId: caller.tenantId,
    ...(caller.actingClientId === undefined ? {} : { act: caller.actingClientId }),
  };
}

/**
 * The caller of an authenticated operation.
 * @param event - The event of the request.
 * @returns The caller, which `authenticatedOperation(...)` verified, or a
 *   `500` when it did not run for the request.
 */
export function readCaller(event: H3Event): IResult<Caller, RequestError> {
  const caller = event.context[callerKey] as Caller | undefined;
  if (caller !== undefined) return ok(caller);
  return err({
    code: "internal",
    detail: "The request could not be completed.",
    cause: new Error("authenticatedOperation(...) did not run for this request."),
  });
}

/**
 * The route middleware every operation under `/v1` and `/mcp` starts with,
 * in this order: `describeOperation` (operationId and
 * error format, so every later error is written right), then the product
 * authentication: only a platform JWT for the audience `mcp-gateway` from
 * the configured platform, issued by the tenant the request came through, is accepted (`401` `unauthenticated` otherwise,
 * `503` `platform_unavailable` while the platform's keys cannot be read);
 * every later log entry of the request names the caller (`sub`,
 * `tenantId`, `act`).
 * The gateway has no host-dependent servers (the tenant is the JWT's) and
 * no rate limits of its own (the platform proxy has them). A creating
 * `POST` appends `idempotency()`; every route ends with
 * `operationResponses(...)`.
 */
export function authenticatedOperation(operationId: string): Middleware[] {
  return [describeOperation({ operationId }), authenticateCaller];
}
