import type { ICatalogTool } from "./ICatalogTool.ts";

/** The tools of a virtual server of the catalog. */
export interface ICatalogToolsTableProps {
  /** The tools, in the order a person reads them. */
  readonly tools: readonly ICatalogTool[];
}
