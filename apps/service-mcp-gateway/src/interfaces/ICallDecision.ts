import type { IAuditReason } from "./IAuditReason.ts";

/**
 * The decision of a call and why, as the call path's
 * authorisation decides it (`ToolCallDecision` of the mcp module):
 * `allowed` with `granted`, `observed` with `permission_missing` (admitted in
 * observe mode only), or `denied` with the refusal; `permission` is the
 * per-object permission the decision rests on.
 */
export interface ICallDecision {
  /** `allowed`, `observed` or `denied`. */
  readonly decision: "allowed" | "observed" | "denied";
  /** `granted`, or the refusal. */
  readonly reason: IAuditReason;
  /** The per-object permission, e.g. `mcp_gateway/tool#call`. */
  readonly permission?: string;
}
