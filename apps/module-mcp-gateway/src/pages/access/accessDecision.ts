import type { KillSwitch, Server, Tool, ToolPermissionCheck } from "@funduslabs/mcp-gateway-sdk";

/** What a decision of the gateway is explained with: the tone, the text's key in `pages.access.decision` and its values. */
export interface AccessDecision {
  readonly tone: "success" | "warning" | "danger";
  readonly key:
    | "allowed"
    | "observed"
    | "noPermission"
    | "stoppedPerson"
    | "notAdmitted"
    | "stoppedServer"
    | "stoppedTool"
    | "serverBlocked"
    | "toolNotApproved"
    | "notAvailable";
  readonly values?: Readonly<Record<string, string>>;
}

/** What the console knows besides the check: the tool, its server and the kill switches in effect, where it may read them. */
export interface AccessDecisionContext {
  readonly tool?: Pick<Tool, "status"> | undefined;
  readonly server?: Pick<Server, "status"> | undefined;
  /**
   * The kill switches not yet released that stop the person, the tool or its
   * server; `undefined` without `mcp_gateway.use_kill_switch`, which alone
   * may read them (and their reasons).
   */
  readonly killSwitches?: readonly KillSwitch[] | undefined;
}

/**
 * Explains in one sentence what the gateway decides for a `tools/call` of
 * the checked person (ADR 0001 §3, ADR 0023 §7, ADR 0026 §2): the first
 * reason in the order the call path refuses, the person before the tool and
 * a kill switch before the approval; a missing grant last, since observe
 * mode lets it through. A kill switch not yet released refuses even where
 * the check, which reads SpiceDB, does not show it yet: the call path reads
 * it from PostgreSQL first (ADR 0023 §7).
 */
export function accessDecisionOf(
  check: ToolPermissionCheck,
  context: AccessDecisionContext = {},
): AccessDecision {
  const stop = (scope: KillSwitch["scope"]) =>
    context.killSwitches?.find(
      (killSwitch) => killSwitch.scope === scope && killSwitch.status !== "released",
    );
  const person = stop("person");
  if (person !== undefined)
    return { tone: "danger", key: "stoppedPerson", values: { reason: person.reason } };
  if (!check.admitted) return { tone: "danger", key: "notAdmitted" };
  const server = stop("server");
  if (server !== undefined)
    return { tone: "danger", key: "stoppedServer", values: { reason: server.reason } };
  const tool = stop("tool");
  if (tool !== undefined) return { tone: "danger", key: "stoppedTool", values: { reason: tool.reason } };
  if (!check.available) {
    if (context.server?.status === "blocked") return { tone: "danger", key: "serverBlocked" };
    if (context.tool !== undefined && context.tool.status !== "approved")
      return { tone: "danger", key: "toolNotApproved" };
    return { tone: "danger", key: "notAvailable" };
  }
  if (check.call) return { tone: "success", key: "allowed" };
  if (check.allowed) return { tone: "warning", key: "observed" };
  return { tone: "danger", key: "noPermission" };
}
