import type { ICatalogPages } from "./ICatalogPages.ts";

/** The pages of the catalog whose filters are shown. */
export interface ICatalogFiltersProps {
  /** The pages of the catalog. */
  readonly pages: ICatalogPages;
}
