import type { LogFields } from "@funduslabs/core";
import {
  createProductAuthenticationMiddleware,
  describeOperation,
  type PlatformCaller,
  readPlatformCaller,
  readRequestFields,
} from "@funduslabs/server";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "../../readApplicationContext.ts";
import { setRequestLogger } from "../requestLogger.ts";

/** The product authentication of `@funduslabs/server`. */
const authenticate = createProductAuthenticationMiddleware({
  verifierOf: (event) => readApplicationContext(event).verifyPlatformJwt,
});

/**
 * The product authentication, whose request logger then adds `sub`,
 * `tenantId` and, for a client acting for the principal, `act` to every
 * entry. A refused JWT is a `401`, which is never logged: the entry the
 * authentication writes for it at `info` is dropped.
 */
const authenticateCaller: Middleware = async (event, next) => {
  const logger = readRequestFields(event).logger;
  setRequestLogger(event, { ...logger, info: () => {} });
  let authenticated = false;
  try {
    return await authenticate(event, () => {
      authenticated = true;
      setRequestLogger(event, logger.child(callerFieldsOf(readPlatformCaller(event))));
      return next();
    });
  } finally {
    if (!authenticated) setRequestLogger(event, logger);
  }
};

/** The fields of the caller every log entry of an authenticated request carries. */
function callerFieldsOf(caller: PlatformCaller): LogFields {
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
 * the configured platform is accepted (`401` `unauthenticated` otherwise,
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
