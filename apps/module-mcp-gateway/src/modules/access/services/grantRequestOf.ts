import type { IPermissionGrant } from "@fundusstack/mcp-gateway-sdk";
import { WHOLE_SERVER } from "../constants/WHOLE_SERVER.ts";
import type { IGrantRequestOfArgs } from "../interfaces/IGrantRequestOfArgs.ts";

/**
 * The grant the dialog asks for: on the whole server with the chosen access,
 * or on one tool.
 * @param args The server, who receives the access, whether a team grant reaches its subteams, what the
 *   grant is on and which access a grant on the whole server gives.
 * @returns The request of the grant.
 */
export function grantRequestOf({
  serverId,
  subject,
  shouldIncludeSubteams,
  on,
  access,
}: IGrantRequestOfArgs): IPermissionGrant {
  const recipient =
    subject.type === "team"
      ? { type: "team" as const, id: subject.id, shouldIncludeSubteams }
      : { type: subject.type, id: subject.id };
  return on === WHOLE_SERVER
    ? { access, subject: recipient, serverId }
    : { access: "tools", subject: recipient, toolId: on };
}
