import type { ICatalogClient } from "../interfaces/ICatalogClient.ts";

/** The clients of a setup, in the order of their tabs. */
export const CATALOG_CLIENTS = [
  "claude",
  "cursor",
  "vscode",
  "generic",
] as const satisfies readonly ICatalogClient[];
