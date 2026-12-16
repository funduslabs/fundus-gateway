import type { ServerTools } from "../../../interfaces/ServerTools.ts";
import type { PickedTool } from "../interfaces/PickedTool.ts";

/**
 * The selectable tools by id, with what the form shows of them.
 * @param servers The approved servers with their selectable tools.
 * @returns The tools by id.
 */
export function pickableToolsOf(servers: readonly ServerTools[]): ReadonlyMap<string, PickedTool> {
  return new Map(
    servers.flatMap(({ server, tools }) =>
      tools.map((tool): [string, PickedTool] => [
        tool.id,
        { toolId: tool.id, name: tool.name, exposedName: tool.exposedName, serverName: server.name },
      ]),
    ),
  );
}
