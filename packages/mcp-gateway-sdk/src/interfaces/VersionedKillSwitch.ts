import type { KillSwitch } from "./KillSwitch.ts";

/** A kill switch read with its strong `ETag`. */
export type VersionedKillSwitch = KillSwitch & {
  /** The kill switch's `ETag`, as the gateway sent it. */
  readonly etag: string;
};
