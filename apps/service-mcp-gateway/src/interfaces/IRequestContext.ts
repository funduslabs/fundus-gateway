import type { IRequestFields } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "./IApplicationContext.ts";
import type { ICaller } from "./ICaller.ts";

/**
 * The context every handler, service, repository, client and mapper of an
 * authenticated operation gets as its first argument: the application
 * context, what is known about the current request (`IRequestFields` of
 * `@fundusstack/server-sdk/http`) and the caller from the verified platform JWT.
 * `readRequestContext` reads it from the request.
 */
export interface IRequestContext extends IApplicationContext, IRequestFields {
  /** Logger that adds `traceId`, `spanId`, `sub`, `tenantId` and `act` to every entry. */
  readonly logger: IRequestFields["logger"];
  /** Who calls: tenant, principal and acting client, only from the platform JWT. */
  readonly caller: ICaller;
}
