/** How a call ended. */
export const AUDIT_OUTCOMES = [
  "succeeded",
  "failed",
  "denied",
  "timed_out",
  "cancelled",
  "abandoned",
  "unknown",
] as const;
