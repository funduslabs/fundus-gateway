/**
 * Why a tool in the catalog is not usable by the caller,
 * in this precedence: the caller is stopped by the kill
 * switch, the tool's changed definition awaits approval,
 * its server's definitions were not checked recently,
 * the tool is otherwise unavailable (stopped), or the caller lacks a grant.
 */
export const CATALOG_TOOL_REASONS = [
  "stopped",
  "awaiting_approval",
  "server_unavailable",
  "unavailable",
  "permission_missing",
] as const;
