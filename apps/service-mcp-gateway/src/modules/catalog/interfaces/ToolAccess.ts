import type { catalogToolReasons } from "../constants/catalogToolReasons.ts";

/** Whether the caller can use a tool now and, if not, why. */
export interface ToolAccess {
  /** `tool#admit`: what a `tools/call` of the caller enforces. */
  readonly usable: boolean;
  /** Why the caller cannot use it; `null` when usable. */
  readonly reason: (typeof catalogToolReasons)[number] | null;
}
