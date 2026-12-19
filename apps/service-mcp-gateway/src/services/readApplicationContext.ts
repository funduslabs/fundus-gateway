import type { H3Event } from "nitro";
import { applicationContextKey } from "../constants/applicationContextKey.ts";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";

/**
 * Reads the application context that the Nitro plugin attached to a request
 * event.
 */
export function readApplicationContext(event: H3Event): ApplicationContext {
  return event.context[applicationContextKey] as ApplicationContext;
}
