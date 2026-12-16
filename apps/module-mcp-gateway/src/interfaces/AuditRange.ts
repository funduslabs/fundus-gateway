import type { auditRanges } from "../constants/auditRanges.ts";

/** A range of `auditRanges`, or `custom` with its own start and end. */
export type AuditRange = keyof typeof auditRanges | "custom";
