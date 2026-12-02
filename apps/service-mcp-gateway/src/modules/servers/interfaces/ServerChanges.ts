import type { ServerOwner } from "./ServerOwner.ts";

/** The attributes an update changes, and those that follow from a new URL. */
export interface ServerChanges {
  readonly name?: string;
  readonly description?: string;
  readonly url?: string;
  readonly owner?: ServerOwner;
  readonly status?: string;
  readonly discoveryNextStep?: string | null;
  readonly discoveredAt?: Date | null;
}
