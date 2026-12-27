import type { APPROVAL_STATUS_FILTERS } from "../constants/APPROVAL_STATUS_FILTERS.ts";

/** A status filter of the inbox. */
export type IApprovalStatusFilter = keyof typeof APPROVAL_STATUS_FILTERS;
