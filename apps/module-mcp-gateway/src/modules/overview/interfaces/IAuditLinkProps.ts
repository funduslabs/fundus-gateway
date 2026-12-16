import type { ReactNode } from "react";
import type { AuditLinkFilter } from "./AuditLinkFilter.ts";
import type { OverviewRange } from "./OverviewRange.ts";

/** The records a link into the audit explorer opens, and its text. */
export interface IAuditLinkProps {
  /** The range of the records. */
  readonly range: OverviewRange;
  /** What the records are narrowed to. */
  readonly filter?: AuditLinkFilter;
  /** The text of the link. */
  readonly children: ReactNode;
}
