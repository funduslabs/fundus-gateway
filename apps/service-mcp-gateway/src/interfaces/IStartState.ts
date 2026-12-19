/**
 * What the start in the background has done; `/api/mcp-gateway/v1/health/ready` fails until
 * the database is migrated.
 */
export interface IStartState {
  /** Whether the migrations ran and the application role passed its check. */
  isDatabaseReady: boolean; // oxlint-disable-line fundus/types -- the start sets it once the database is ready
}
