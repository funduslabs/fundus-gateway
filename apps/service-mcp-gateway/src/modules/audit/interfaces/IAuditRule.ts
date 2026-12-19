import type { IAuditReason } from "../../../interfaces/IAuditReason.ts";

/**
 * The rule of the explanation of a record (`AUDIT_RULES`): the reason, or
 * `observe_mode` for a call admitted only by observe mode.
 */
export type IAuditRule = IAuditReason | "observe_mode";
