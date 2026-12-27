/**
 * The rule of the explanation of a record ("why was this blocked?"): the
 * reason, except a call admitted only by observe mode (`observe_mode`, a
 * would-be denial for a missing grant). `stopped` covers a kill switch and
 * a blocked server alike; the record does not say which.
 */
export const AUDIT_RULES = [
  "granted",
  "observe_mode",
  "permission_missing",
  "awaiting_approval",
  "stopped",
  "server_unchecked",
  "connection_missing",
  "invalid_request",
  "input_refused",
] as const;
