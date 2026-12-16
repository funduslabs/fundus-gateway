import type { ReactNode } from "react";

/** The page below the catalog. */
export interface ICatalogBreadcrumbProps {
  /** The name of the current page. */
  readonly current: ReactNode;
}
