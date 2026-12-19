import type { IKillSwitch, IServer, ITool } from "@fundusstack/mcp-gateway-sdk";

/** What the console knows besides the check: the tool, its server and the kill switches in effect, where it may read them. */
export interface IAccessDecisionContext {
  /** The tool the check is for. */
  readonly tool?: Pick<ITool, "status"> | undefined;
  /** The tool's server. */
  readonly server?: Pick<IServer, "status"> | undefined;
  /**
   * The kill switches not yet released that stop the person, the tool or its
   * server; `undefined` without `mcp-gateway.use_kill_switch`, which alone
   * may read them (and their reasons).
   */
  readonly killSwitches?: readonly IKillSwitch[] | undefined;
}
