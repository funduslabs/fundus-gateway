import type { CatalogTool } from "../interfaces/CatalogTool.ts";

/**
 * The tool's catalog description in the console's language; German falls back to English when empty.
 * @param tool The tool.
 * @param language The console's language.
 * @returns The description.
 */
export function catalogDescriptionOf(tool: CatalogTool, language: string): string {
  return language === "de" && tool.description.de !== "" ? tool.description.de : tool.description.en;
}
