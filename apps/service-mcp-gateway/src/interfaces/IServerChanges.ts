import type { IServerOwner } from "./IServerOwner.ts";

/** The attributes an update changes, and those that follow from a new URL. */
export interface IServerChanges {
  readonly name?: string;
  readonly description?: string;
  readonly url?: string;
  readonly owner?: IServerOwner;
  readonly status?: string;
  /** Why the status was set; `null` (the default with a status) clears it. */
  readonly statusReason?: string | null;
  readonly observed?: boolean; // oxlint-disable-line fundus/names -- event field, renamed with the wire names (FUN-262)
  readonly discoveryNextStep?: string | null;
  readonly discoveredAt?: Date | null;
}
