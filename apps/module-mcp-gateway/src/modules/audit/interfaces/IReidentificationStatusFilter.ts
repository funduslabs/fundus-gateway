import type { REIDENTIFICATION_STATUS_FILTERS } from "../constants/REIDENTIFICATION_STATUS_FILTERS.ts";

/** A status filter of the inbox of re-identifications. */
export type IReidentificationStatusFilter = keyof typeof REIDENTIFICATION_STATUS_FILTERS;
