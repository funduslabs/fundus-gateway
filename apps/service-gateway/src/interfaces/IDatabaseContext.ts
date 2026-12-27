import type { IStartState } from "./IStartState.ts";
import type { IGatewayDatabase } from "./IGatewayDatabase.ts";

/**
 * The part of the application context that database code needs.
 */
export interface IDatabaseContext {
  /** The pool of the application role. */
  readonly database: IGatewayDatabase;
  /** Whether the start migrated the database; tenant transactions wait for it. */
  readonly start: Pick<IStartState, "isDatabaseReady">;
}
