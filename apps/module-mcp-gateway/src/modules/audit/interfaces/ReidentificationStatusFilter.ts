import type { reidentificationStatusFilters } from "../constants/reidentificationStatusFilters.ts";

/** A status filter of the inbox of re-identifications. */
export type ReidentificationStatusFilter = keyof typeof reidentificationStatusFilters;
