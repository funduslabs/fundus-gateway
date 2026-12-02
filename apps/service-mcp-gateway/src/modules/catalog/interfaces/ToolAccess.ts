import type { catalogToolReasons } from "../catalogConstants.ts";

/** Whether the caller can use a tool now and, if not, why (ADR 0014 §3). */
export interface ToolAccess {
  /** `tool#admit`: what a `tools/call` of the caller enforces. */
  readonly usable: boolean;
  /** Why the caller cannot use it; `null` when usable. */
  readonly reason: (typeof catalogToolReasons)[number] | null;
}
