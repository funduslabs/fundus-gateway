import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";

/** A key of the explorer's state that may be missing: a filter, a custom range's bound or the open record. */
export type IAuditSearchOptionalKey = Exclude<keyof IAuditSearch, "range" | "decision">;
