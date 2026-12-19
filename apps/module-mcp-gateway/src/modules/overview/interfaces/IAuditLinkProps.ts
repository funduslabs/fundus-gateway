import type { ReactNode } from "react";
import type { IAuditLinkFilter } from "./IAuditLinkFilter.ts";
import type { IOverviewRange } from "./IOverviewRange.ts";

/** The records a link into the audit explorer opens, and its text. */
export interface IAuditLinkProps {
  /** The range of the records. */
  readonly range: IOverviewRange;
  /** What the records are narrowed to. */
  readonly filter?: IAuditLinkFilter;
  /** The text of the link. */
  readonly children: ReactNode;
}
