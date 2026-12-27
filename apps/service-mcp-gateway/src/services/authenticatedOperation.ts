import { type ILogFields } from "@fundusstack/platform-sdk/core";
import {
  authenticateProductRequest,
  describeOperation,
  readBearerToken,
  readRequestFields,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "./readApplicationContext.ts";
import { callerOf } from "./callerOf.ts";
import { verifierOfOrigin } from "./verifierOfOrigin.ts";
import { tenantOriginOf } from "./tenantOriginOf.ts";
import type { ICaller } from "../interfaces/ICaller.ts";
import { setRequestLogger } from "./setRequestLogger.ts";
import { CALLER_KEY } from "../constants/CALLER_KEY.ts";

/**
 * The product authentication of `@fundusstack/server-sdk/http`, whose request logger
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
  Object.assign(event.context, { [CALLER_KEY]: caller });
  const fields = readRequestFields(event);
  if (!fields.isOk) return toHttpError(fields.error);
  setRequestLogger(event, fields.value.logger.child(callerFieldsOf(caller)));
  return next();
};

/** The fields of the caller every log entry of an authenticated request carries. */
function callerFieldsOf(caller: ICaller): ILogFields {
  return {
    sub: caller.principal.id,
    tenantId: caller.tenantId,
    ...(caller.actingClientId === undefined ? {} : { act: caller.actingClientId }),
  };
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
 *
 * @param operationId - The OpenAPI operationId of the route.
 * @returns The operation's description followed by the caller's authentication.
 */
export function authenticatedOperation(operationId: string): Middleware[] {
  return [describeOperation({ operationId }), authenticateCaller];
}
