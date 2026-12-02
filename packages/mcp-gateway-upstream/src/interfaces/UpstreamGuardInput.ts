/** Input of `createUpstreamGuard`. */
export interface UpstreamGuardInput {
  /** Host names or addresses of the gateway's own infrastructure (PostgreSQL, Valkey, SpiceDB, the platform's internal API). */
  readonly protectedHosts: readonly string[];
  /**
   * Allows loopback, for development and tests where every party runs on
   * one host. Protected addresses on loopback are then allowed as well;
   * cloud metadata and the rest of link-local stay refused.
   */
  readonly allowLoopback?: boolean;
  /** How often the protected hosts are resolved again; 60 s by default. */
  readonly refreshIntervalMs?: number;
  /** Called when a protected host cannot be resolved; its last known addresses stay protected. */
  readonly onResolveFailed?: (host: string, error: unknown) => void;
  /** Called when the protected addresses changed and pooled connections are dropped. */
  readonly onChanged?: (addresses: readonly string[]) => void;
}
