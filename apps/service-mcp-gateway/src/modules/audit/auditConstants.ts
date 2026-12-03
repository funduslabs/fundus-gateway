/** The decisions of a call (ADR 0003 §1). */
export const auditDecisions = ["allowed", "denied", "observed"] as const;

/** Why a call was decided as it was (ADR 0003 §1): `granted`, or the refusal. */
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

/** How a call ended (ADR 0002 §8.4). */
export const auditOutcomes = [
  "succeeded",
  "failed",
  "denied",
  "timed_out",
  "cancelled",
  "abandoned",
  "unknown",
] as const;

/**
 * The rule of the explanation of a record ("why was this blocked?"): the
 * reason, except a call admitted only by observe mode (`observe_mode`, a
 * would-be denial for a missing grant). `stopped` covers a kill switch and
 * a blocked server alike; the record does not say which (ADR 0003 §1).
 */
export const auditRules = [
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

/** The formats of an export (ADR 0003 §7): the records as JSON lines, or OCSF events as JSON lines. */
export const auditExportFormats = ["json", "ocsf"] as const;

/** The media type of an export: one JSON object per line. */
export const jsonLinesMediaType = "application/x-ndjson";

/** How many records an export reads per transaction while it streams. */
export const exportBatchSize = 500;
