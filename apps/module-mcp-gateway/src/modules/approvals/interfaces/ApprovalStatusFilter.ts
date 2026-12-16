import type { approvalStatusFilters } from "../constants/approvalStatusFilters.ts";

/** A status filter of the inbox. */
export type ApprovalStatusFilter = keyof typeof approvalStatusFilters;
