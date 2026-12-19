import type { IKillSwitch } from "./IKillSwitch.ts";

/** A kill switch read with its strong `ETag`. */
export type IVersionedKillSwitch = IKillSwitch & {
  /** The kill switch's `ETag`, as the gateway sent it. */
  readonly etag: string;
};
