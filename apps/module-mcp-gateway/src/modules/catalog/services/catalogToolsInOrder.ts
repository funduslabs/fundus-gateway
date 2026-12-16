import type { CatalogTool } from "../interfaces/CatalogTool.ts";

/**
 * The tools in the order a person reads them: those they can use first, then the others, each by exposed name.
 * @param tools The tools.
 * @returns The tools in that order.
 */
export function catalogToolsInOrder(tools: readonly CatalogTool[]): CatalogTool[] {
  const rank = (tool: CatalogTool) => (tool.reason === null ? 0 : 1);
  return tools.toSorted(
    (left, right) => rank(left) - rank(right) || left.exposedName.localeCompare(right.exposedName),
  );
}
