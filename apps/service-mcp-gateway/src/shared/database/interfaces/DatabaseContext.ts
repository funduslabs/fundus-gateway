import type { GatewayDatabase } from "./GatewayDatabase.ts";

/**
 * The part of the application context that database code needs.
 */
export interface DatabaseContext {
  /** The pool of the application role. */
  readonly database: GatewayDatabase;
}
