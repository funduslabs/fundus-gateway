import type { IPermission, IPermissionGrant } from "@fundusstack/mcp-gateway-sdk";
import type { ISubject } from "../../../interfaces/ISubject.ts";
import { WHOLE_SERVER } from "../constants/WHOLE_SERVER.ts";

/**
 * The grant the dialog asks for: on the whole server with the chosen access,
 * or on one tool.
 * @param serverId The server.
 * @param subject Who receives the access.
 * @param shouldIncludeSubteams Whether a team grant reaches the members of its subteams too.
 * @param on The tool's id, or `WHOLE_SERVER`.
 * @param access What a grant on the whole server gives.
 * @returns The request of the grant.
 */
export function grantRequestOf(
  serverId: string,
  subject: ISubject,
  shouldIncludeSubteams: boolean,
  on: string,
  access: IPermission["access"],
): IPermissionGrant {
  const recipient =
    subject.type === "team"
      ? { type: "team" as const, id: subject.id, includeSubteams: shouldIncludeSubteams }
      : { type: subject.type, id: subject.id };
  return on === WHOLE_SERVER
    ? { access, subject: recipient, serverId }
    : { access: "tools", subject: recipient, toolId: on };
}
