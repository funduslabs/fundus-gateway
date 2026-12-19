import type { CATALOG_TOOL_REASONS } from "../constants/CATALOG_TOOL_REASONS.ts";

/** Whether the caller can use a tool now and, if not, why. */
export interface IToolAccess {
  /** `tool#admit`: what a `tools/call` of the caller enforces. */
  readonly isUsable: boolean;
  /** Why the caller cannot use it; `null` when it is usable. */
  readonly reason: (typeof CATALOG_TOOL_REASONS)[number] | null;
}
