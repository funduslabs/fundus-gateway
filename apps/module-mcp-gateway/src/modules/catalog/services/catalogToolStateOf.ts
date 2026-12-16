import type { CatalogTool } from "../interfaces/CatalogTool.ts";
import type { CatalogToolState } from "../interfaces/CatalogToolState.ts";

/**
 * The state of a tool for the person.
 * @param tool The tool.
 * @returns Its state.
 */
export function catalogToolStateOf(tool: CatalogTool): CatalogToolState {
  if (tool.reason !== null) return tool.reason;
  return tool.connection === "missing" ? "connect" : "ready";
}
