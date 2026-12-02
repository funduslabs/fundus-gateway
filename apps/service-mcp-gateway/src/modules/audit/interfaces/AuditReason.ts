/** Why a call was decided as it was (ADR 0003 §1): `granted`, or the refusal. */
export type AuditReason =
  | "granted"
  | "permission_missing"
  | "awaiting_approval"
  | "stopped"
  | "server_unchecked"
  | "connection_missing"
  | "invalid_request"
  | "input_refused";
