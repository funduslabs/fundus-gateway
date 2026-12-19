import type { ReactNode } from "react";

/** The page below the audit log, and whether it is below the inbox of re-identifications. */
export interface IAuditBreadcrumbProps {
  /** The name of the current page. */
  readonly current: ReactNode;
  /** Whether the page is below the inbox of re-identifications. */
  readonly isInReidentifications?: boolean;
}
