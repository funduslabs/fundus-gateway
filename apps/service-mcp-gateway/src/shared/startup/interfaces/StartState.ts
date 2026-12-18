/**
 * What the start in the background has done; `/api/mcp-gateway/v1/health/ready` fails until
 * the database is migrated.
 */
export interface StartState {
  /** Whether the migrations ran and the application role passed its check. */
  databaseReady: boolean;
}
