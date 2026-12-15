import { readPlatformCaller, readRequestFields } from "@funduslabs/server";
import type { H3Event } from "nitro";
import { readApplicationContext } from "../readApplicationContext.ts";
import type { RequestContext } from "../shared/interfaces/RequestContext.ts";

/**
 * The request context of an authenticated operation, which handlers,
 * services and repositories take as their first argument: the application
 * context, the request fields (trace context, a logger that names the trace
 * and the caller, client address) and the caller the product authentication verified. Fails when
 * `authenticatedOperation(...)` did not run before.
 */
export function readRequestContext(event: H3Event): RequestContext {
  return {
    ...readApplicationContext(event),
    ...readRequestFields(event),
    caller: readPlatformCaller(event),
  };
}
