/**
 * The tool statuses the catalog shows: an approved tool, and
 * one whose changed definition awaits approval, with its approved one. A
 * tool never approved, or rejected, is not shown.
 */
export const CATALOG_TOOL_STATUSES = ["approved", "changed"] as const;
