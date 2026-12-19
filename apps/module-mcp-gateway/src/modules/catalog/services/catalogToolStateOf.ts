import type { ICatalogTool } from "../interfaces/ICatalogTool.ts";
import type { ICatalogToolState } from "../interfaces/ICatalogToolState.ts";

/**
 * The state of a tool for the person.
 * @param tool The tool.
 * @returns Its state.
 */
export function catalogToolStateOf(tool: ICatalogTool): ICatalogToolState {
  if (tool.reason !== null) return tool.reason;
  return tool.connection === "missing" ? "connect" : "ready";
}
