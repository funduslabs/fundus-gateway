import type { PlatformCaller, RequestFields } from "@funduslabs/server";
import type { ApplicationContext } from "./ApplicationContext.ts";

/**
 * The context every handler, service, repository, client and mapper of an
 * authenticated operation gets as its first argument: the application
 * context, what is known about the current request (`RequestFields` of
 * `@funduslabs/server`) and the caller from the verified platform JWT.
 * `readRequestContext` reads it from the request.
 */
export interface RequestContext extends ApplicationContext, RequestFields {
  /** Logger that adds `traceId`, `spanId`, `sub`, `tenantId` and `act` to every entry. */
  readonly logger: RequestFields["logger"];
  /** Who calls: tenant, principal and acting client, only from the platform JWT. */
  readonly caller: PlatformCaller;
}
