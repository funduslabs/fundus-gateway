import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";

/**
 * Whether a value of a request's context is the application context that
 * the Nitro plugin put there: an object with the configuration and logger
 * of the service.
 * @param value - The value under `APPLICATION_CONTEXT_KEY`.
 * @returns `true` for the application context, `false` when nothing or something else is there.
 */
export function isApplicationContext(value: unknown): value is IApplicationContext {
  return typeof value === "object" && value !== null && "config" in value && "logger" in value;
}
