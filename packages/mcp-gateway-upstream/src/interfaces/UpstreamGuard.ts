import type { AddressGuard } from "@funduslabs/server";

/** The address guard of upstream connections, kept current (`createUpstreamGuard`). */
export interface UpstreamGuard {
  /**
   * The current guard. Waits for the first resolution of the protected
   * hosts and fails with `upstream_guard_unavailable` while any of them
   * has never been resolved.
   */
  current(): Promise<AddressGuard>;
  /** The protected addresses of the current guard. */
  protectedAddresses(): readonly string[];
  /** Stops resolving again. */
  close(): void;
}
