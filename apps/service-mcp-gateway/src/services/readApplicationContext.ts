import type { H3Event } from "nitro";
import { APPLICATION_CONTEXT_KEY } from "../constants/APPLICATION_CONTEXT_KEY.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";

/**
 * Reads the application context that the Nitro plugin attached to a request
 * event.
 */
export function readApplicationContext(event: H3Event): IApplicationContext {
  return event.context[APPLICATION_CONTEXT_KEY] as IApplicationContext;
}
