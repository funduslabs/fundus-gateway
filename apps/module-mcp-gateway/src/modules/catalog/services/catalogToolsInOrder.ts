import type { ICatalogTool } from "../interfaces/ICatalogTool.ts";

const rank = (tool: ICatalogTool) => (tool.reason === null ? 0 : 1);

/**
 * The tools in the order a person reads them: those they can use first, then the others, each by exposed name.
 * @param tools The tools.
 * @returns The tools in that order.
 */
export function catalogToolsInOrder(tools: readonly ICatalogTool[]): ICatalogTool[] {
  return tools.toSorted(
    (left, right) => rank(left) - rank(right) || left.exposedName.localeCompare(right.exposedName),
  );
}
