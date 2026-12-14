/**
 * Why a tool in the catalog is not usable by the caller,
 * in this precedence: the caller is stopped by the kill
 * switch, the tool's changed definition awaits approval,
 * its server's definitions were not checked recently,
 * the tool is otherwise unavailable (stopped), or the caller lacks a grant.
 */
export const catalogToolReasons = [
  "stopped",
  "awaiting_approval",
  "server_unavailable",
  "unavailable",
  "permission_missing",
] as const;

/**
 * The tool statuses the catalog shows: an approved tool, and
 * one whose changed definition awaits approval, with its approved one. A
 * tool never approved, or rejected, is not shown.
 */
export const catalogToolStatuses = ["approved", "changed"] as const;

/**
 * Whether the caller has the personal connection a tool needs: none needed,
 * or needed and missing or present.
 */
export const catalogConnectionStates = ["not_required", "missing", "connected"] as const;

/** Checks per evaluation of the platform's authorisation API. */
export const maxChecksPerEvaluation = 500;

/** Evaluations of one catalog request that run at the same time. */
export const concurrentEvaluations = 4;
