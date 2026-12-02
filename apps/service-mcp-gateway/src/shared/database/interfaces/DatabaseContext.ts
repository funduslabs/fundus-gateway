import type { StartState } from "../../startup/interfaces/StartState.ts";
import type { GatewayDatabase } from "./GatewayDatabase.ts";

/**
 * The part of the application context that database code needs.
 */
export interface DatabaseContext {
  /** The pool of the application role. */
  readonly database: GatewayDatabase;
  /** Whether the start migrated the database; tenant transactions wait for it. */
  readonly start: Pick<StartState, "databaseReady">;
}
