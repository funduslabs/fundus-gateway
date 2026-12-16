import type { ReactNode } from "react";

/** The page the breadcrumb ends with. */
export interface IAccessBreadcrumbProps {
  /** The name of the current page. */
  readonly current: ReactNode;
}
