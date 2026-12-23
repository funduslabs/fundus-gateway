import type { IServerOwner } from "./IServerOwner.ts";

/** The attributes an update changes, and those that follow from a new URL. */
export interface IServerChanges {
  /** The new display name. */
  readonly name?: string;
  /** The new description; empty when none is given. */
  readonly description?: string;
  /** The new MCP endpoint (Streamable HTTP). */
  readonly url?: string;
  /** Who set the new URL, `user` or `service_account`. */
  readonly urlSetByType?: string;
  /** The id of who set the new URL. */
  readonly urlSetById?: string;
  /** The new owner, written to the row's owner type and owner ID. */
  readonly owner?: IServerOwner;
  /** The new status, such as `discovery_pending` or `blocked`. */
  readonly status?: string;
  /** Why the status was set; `null` (the default with a status) clears it. */
  readonly statusReason?: string | null;
  /** Whether tool calls are only evaluated and recorded, not enforced (observe mode). */
  readonly isObserved?: boolean;
  /** What lets a pending discovery run; `null` once none is pending. */
  readonly discoveryNextStep?: string | null;
  /** When the tools were last discovered; `null` clears it. */
  readonly discoveredAt?: Date | null;
}
