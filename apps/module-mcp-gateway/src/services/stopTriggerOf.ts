import type { IKillSwitchTrigger } from "@fundusstack/mcp-gateway-sdk";
import type { IStopChoice } from "../interfaces/IStopChoice.ts";

/**
 * The trigger of what the global "stop" entry has chosen, or `undefined`
 * while nothing (or a team) is chosen.
 * @param choice The kind of target, the id of the chosen server or tool (`""` for none) and the chosen person.
 * @param reason The reason as entered; it is trimmed.
 * @returns The trigger, or `undefined`.
 */
export function stopTriggerOf(
  { scope, chosen, person }: Pick<IStopChoice, "scope" | "chosen" | "person">,
  reason: string,
): IKillSwitchTrigger | undefined {
  if (scope === "person")
    return person === undefined || person.type === "team"
      ? undefined
      : { person: { type: person.type, id: person.id }, reason: reason.trim() };
  if (chosen === "") return undefined;
  return scope === "server"
    ? { serverId: chosen, reason: reason.trim() }
    : { toolId: chosen, reason: reason.trim() };
}
