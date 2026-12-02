import type { GatewayConfig } from "../../../config/interfaces/GatewayConfig.ts";

/**
 * What `migrateDatabase` needs.
 */
export interface MigrationInput {
  /** The configuration with both database URLs. */
  readonly config: Pick<GatewayConfig, "database">;
  /** Aborted when the service stops: closes the migration connection, also while it waits for the lock. */
  readonly signal: AbortSignal;
}
