import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { IClientInfo } from "../interfaces/IClientInfo.ts";

/**
 * How the gateway names itself to upstream MCP servers.
 *
 * @param input - The build whose version it names.
 * @returns The `clientInfo` of every request.
 */
export function clientInfoOf(input: Pick<IApplicationContext, "build">): IClientInfo {
  return { name: "fundus-gateway", version: input.build.version };
}
