/**
 * The authorisation decision of a `tools/call`, which the call path hands
 * to its audit step (ADR 0003 §2: `decision`, `reason`, `permission`).
 * A step after the authorisation that refuses the call (arguments,
 * credential) turns it into `denied` with its own reason.
 */
export interface ToolCallDecision {
  /**
   * `allowed` when `tool#call` held; `observed` when only `tool#admit`
   * did, because the tool's server is in observe mode (ADR 0001 §7);
   * `denied` when the call was refused before it was authorised or by it.
   */
  readonly decision: "allowed" | "observed" | "denied";
  /** `granted`, or why the call was or would have been refused (ADR 0003 §2). */
  readonly reason:
    | "granted"
    | "permission_missing"
    | "awaiting_approval"
    | "stopped"
    | "server_unchecked"
    | "connection_missing"
    | "input_refused"
    | "invalid_request";
  /** The per-object permission the decision rests on: `mcp_gateway/tool#call`, or `mcp_gateway/gateway#admitted` for a caller refused as such. */
  readonly permission: string;
}
