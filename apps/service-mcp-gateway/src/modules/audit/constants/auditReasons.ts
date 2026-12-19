/** Why a call was decided as it was: `granted`, or the refusal. */
export const auditReasons = [
  "granted",
  "permission_missing",
  "awaiting_approval",
  "stopped",
  "server_unchecked",
  "connection_missing",
  "invalid_request",
  "input_refused",
] as const;
