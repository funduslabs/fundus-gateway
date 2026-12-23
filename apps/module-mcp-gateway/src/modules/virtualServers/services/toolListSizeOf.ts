import { LARGE_TOOL_LIST_TOKENS } from "../constants/LARGE_TOOL_LIST_TOKENS.ts";
import type { ISizedTool } from "../interfaces/ISizedTool.ts";
import type { IToolListSize } from "../interfaces/IToolListSize.ts";
import type { IToolRow } from "../interfaces/IToolRow.ts";
import { listedDefinitionOf } from "./listedDefinitionOf.ts";

/** Bytes of JSON per token: a rule of thumb, since every model counts differently. */
const BYTES_PER_TOKEN = 4;

/** How many of the tools with the longest descriptions are named. */
const LONGEST_COUNT = 5;

/**
 * The estimated size of the tool list a client loads when its user may use
 * every tool of the virtual server. Tools clients do not see do not count.
 * @param rows The tools of the virtual server.
 * @returns The size, or `undefined` while the definition of a tool is unknown.
 */
export function toolListSizeOf(rows: readonly IToolRow[]): IToolListSize | undefined {
  if (rows.some((row) => row.isUnknown)) return undefined;
  const tools = rows.flatMap(sizedToolsOf);
  const tokens = tools.reduce((sum, tool) => sum + tool.tokens, 0);
  return {
    toolCount: tools.length,
    tokens,
    isLarge: tokens >= LARGE_TOOL_LIST_TOKENS,
    longestDescriptions: tools
      .filter((tool) => tool.descriptionLength > 0)
      .toSorted((one, other) => other.descriptionLength - one.descriptionLength)
      .slice(0, LONGEST_COUNT),
  };
}

/** The tool with its size; none when clients do not see it. */
function sizedToolsOf({ definition, serverName, tool, unavailable }: IToolRow): ISizedTool[] {
  if (definition === undefined || unavailable !== undefined) return [];
  const json = JSON.stringify(listedDefinitionOf(definition));
  return [
    {
      toolId: tool.toolId,
      exposedName: tool.exposedName,
      serverId: tool.serverId,
      serverName,
      descriptionLength: definition.description?.length ?? 0,
      tokens: Math.ceil(new TextEncoder().encode(json).length / BYTES_PER_TOKEN),
    },
  ];
}
