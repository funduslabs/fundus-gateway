import type { StubWayOutCall } from "./StubWayOutCall.ts";

/** A running stub of the way out of `service-gateway` (`startStubWayOut`). */
export interface StubWayOut {
  /** Its address, the `wayOut.url` of the gateway. */
  readonly url: string;
  /** Every call so far, in order. */
  readonly calls: readonly StubWayOutCall[];
  /** Forgets the calls so far. */
  clearCalls(): void;
  /** Stops it. */
  close(): Promise<void>;
}
