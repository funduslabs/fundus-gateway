import type { ServerOwner } from "./ServerOwner.ts";

/** The attributes an update changes, and those that follow from a new URL. */
export interface ServerChanges {
  readonly name?: string;
  readonly description?: string;
  readonly url?: string;
  readonly owner?: ServerOwner;
  readonly status?: string;
  /** Why the status was set; `null` (the default with a status) clears it. */
  readonly statusReason?: string | null;
  readonly observed?: boolean;
  readonly discoveryNextStep?: string | null;
  readonly discoveredAt?: Date | null;
}
