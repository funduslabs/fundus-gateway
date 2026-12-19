import type { IKillSwitch, IToolPermissionCheck } from "@fundusstack/mcp-gateway-sdk";
import type { IAccessDecision } from "../interfaces/IAccessDecision.ts";
import type { IAccessDecisionContext } from "../interfaces/IAccessDecisionContext.ts";

/**
 * Explains in one sentence what the gateway decides for a `tools/call` of
 * the checked person: the first
 * reason in the order the call path refuses, the person before the tool and
 * a kill switch before the approval; a missing grant last, since observe
 * mode lets it through. A kill switch not yet released refuses even where
 * the check, which reads SpiceDB, does not show it yet: the call path reads
 * it from PostgreSQL first.
 * @param check The gateway's check of the tool for the person.
 * @param context The tool, its server and the kill switches in effect, where the console may read them.
 * @returns The tone, the key of the sentence and its values.
 */
export function accessDecisionOf(
  check: IToolPermissionCheck,
  context: IAccessDecisionContext = {},
): IAccessDecision {
  const stop = (scope: IKillSwitch["scope"]) =>
    context.killSwitches?.find(
      (killSwitch) => killSwitch.scope === scope && killSwitch.status !== "released",
    );
  const person = stop("person");
  if (person !== undefined)
    return { tone: "danger", key: "stoppedPerson", values: { reason: person.reason } };
  if (!check.isAdmitted) return { tone: "danger", key: "notAdmitted" };
  const server = stop("server");
  if (server !== undefined)
    return { tone: "danger", key: "stoppedServer", values: { reason: server.reason } };
  const tool = stop("tool");
  if (tool !== undefined) return { tone: "danger", key: "stoppedTool", values: { reason: tool.reason } };
  if (!check.isAvailable) {
    if (context.server?.status === "blocked") return { tone: "danger", key: "serverBlocked" };
    if (context.tool !== undefined && context.tool.status !== "approved")
      return { tone: "danger", key: "toolNotApproved" };
    return { tone: "danger", key: "notAvailable" };
  }
  if (check.canCall) return { tone: "success", key: "allowed" };
  if (check.isAllowed) return { tone: "warning", key: "observed" };
  return { tone: "danger", key: "noPermission" };
}
