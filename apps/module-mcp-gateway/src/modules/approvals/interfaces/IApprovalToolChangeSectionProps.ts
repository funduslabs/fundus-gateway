import type { ToolSnapshot } from "./ToolSnapshot.ts";

/** The tool's request whose change is shown. */
export interface IApprovalToolChangeSectionProps {
  /** The snapshot of the tool's previous and current definition. */
  readonly snapshot: ToolSnapshot;
}
