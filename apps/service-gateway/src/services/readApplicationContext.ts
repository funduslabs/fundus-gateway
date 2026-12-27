import type { H3Event } from "nitro";
import { APPLICATION_CONTEXT_KEY } from "../constants/APPLICATION_CONTEXT_KEY.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { isApplicationContext } from "./isApplicationContext.ts";

/**
 * Reads the application context that the Nitro plugin attached to a request
 * event.
 *
 * @param event - The request.
 * @returns The application context; throws when the plugin attached none.
 */
export function readApplicationContext(event: H3Event): IApplicationContext {
  const application = event.context[APPLICATION_CONTEXT_KEY];
  if (!isApplicationContext(application)) {
    throw new Error("The application plugin did not attach its context to this request.");
  }
  return application;
}
