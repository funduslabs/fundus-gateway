import type { IAuditSearchOptionalKey } from "./IAuditSearchOptionalKey.ts";

/** A change of a key of the explorer's state, and the keys it clears. */
export interface IAuditSearchWithArgs {
  /** The key to set. */
  readonly key: IAuditSearchOptionalKey;
  /** Its value, or `null` to drop it. */
  readonly value: string | null;
  /** The keys the change clears. */
  readonly cleared?: readonly IAuditSearchOptionalKey[];
}
