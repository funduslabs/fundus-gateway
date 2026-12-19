import type { IKillSwitchTrigger } from "@fundusstack/mcp-gateway-sdk";
import type { IStopTarget } from "../interfaces/IStopTarget.ts";
import type { ISubject } from "../interfaces/ISubject.ts";

/**
 * The trigger of what the global "stop" entry has chosen, or `undefined`
 * while nothing (or a team) is chosen.
 * @param scope The kind of target.
 * @param chosen The id of the chosen server or tool, `""` for none.
 * @param person The chosen person.
 * @param reason The reason as entered; it is trimmed.
 * @returns The trigger, or `undefined`.
 */
export function stopTriggerOf(
  scope: IStopTarget["scope"],
  chosen: string,
  person: ISubject | undefined,
  reason: string,
): IKillSwitchTrigger | undefined {
  return scope === "person"
    ? person === undefined || person.type === "team"
      ? undefined
      : { person: { type: person.type, id: person.id }, reason: reason.trim() }
    : chosen === ""
      ? undefined
      : scope === "server"
        ? { serverId: chosen, reason: reason.trim() }
        : { toolId: chosen, reason: reason.trim() };
}
