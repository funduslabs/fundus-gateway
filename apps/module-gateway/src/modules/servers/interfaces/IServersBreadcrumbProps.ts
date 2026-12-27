import type { ReactNode } from "react";

/** The page the breadcrumb ends at. */
export interface IServersBreadcrumbProps {
  /** The name of the current page. */
  readonly current: ReactNode;
}
