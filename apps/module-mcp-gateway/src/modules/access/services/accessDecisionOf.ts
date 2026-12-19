import type { IKillSwitch, IToolPermissionCheck } from "@fundusstack/mcp-gateway-sdk";
import type { IAccessDecision } from "../interfaces/IAccessDecision.ts";
import type { IAccessDecisionContext } from "../interfaces/IAccessDecisionContext.ts";

/** The sentence of a kill switch in effect, per scope. */
const STOPPED_KEYS = {
  person: "stoppedPerson",
  server: "stoppedServer",
  tool: "stoppedTool",
} as const satisfies Readonly<Record<IKillSwitch["scope"], IAccessDecision["key"]>>;

/**
 * The decision of a kill switch of a scope that is not yet released.
 * @param context The kill switches in effect, where the console may read them.
 * @param scope The scope of the kill switch.
 * @returns The decision, or `undefined` without such a kill switch.
 */
function stoppedOf(
  context: IAccessDecisionContext,
  scope: IKillSwitch["scope"],
): IAccessDecision | undefined {
  const killSwitch = context.killSwitches?.find(
    (candidate) => candidate.scope === scope && candidate.status !== "released",
  );
  if (killSwitch === undefined) return undefined;
  return { tone: "danger", key: STOPPED_KEYS[scope], values: { reason: killSwitch.reason } };
}

/**
 * Why the tool is not available: its server is blocked, its definition is not approved, or neither is known.
 * @param context The tool and its server, where the console may read them.
 * @returns The decision.
 */
function unavailableOf(context: IAccessDecisionContext): IAccessDecision {
  if (context.server?.status === "blocked") return { tone: "danger", key: "serverBlocked" };
  if (context.tool !== undefined && context.tool.status !== "approved")
    return { tone: "danger", key: "toolNotApproved" };
  return { tone: "danger", key: "notAvailable" };
}

/**
 * What the grants decide for an available tool: allowed, let through by observe mode, or refused.
 * @param check The gateway's check of the tool for the person.
 * @returns The decision.
 */
function grantedOf(check: IToolPermissionCheck): IAccessDecision {
  if (check.canCall) return { tone: "success", key: "allowed" };
  if (check.isAllowed) return { tone: "warning", key: "observed" };
  return { tone: "danger", key: "noPermission" };
}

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
  const person = stoppedOf(context, "person");
  if (person !== undefined) return person;
  if (!check.isAdmitted) return { tone: "danger", key: "notAdmitted" };
  const stopped = stoppedOf(context, "server") ?? stoppedOf(context, "tool");
  if (stopped !== undefined) return stopped;
  if (!check.isAvailable) return unavailableOf(context);
  return grantedOf(check);
}
