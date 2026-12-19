import type { IServerTools } from "../../../interfaces/IServerTools.ts";
import type { IPickedTool } from "../interfaces/IPickedTool.ts";

/**
 * The selectable tools by id, with what the form shows of them.
 * @param servers The approved servers with their selectable tools.
 * @returns The tools by id.
 */
export function pickableToolsOf(servers: readonly IServerTools[]): ReadonlyMap<string, IPickedTool> {
  return new Map(
    servers.flatMap(({ server, tools }) =>
      tools.map((tool): [string, IPickedTool] => [
        tool.id,
        { toolId: tool.id, name: tool.name, exposedName: tool.exposedName, serverName: server.name },
      ]),
    ),
  );
}
