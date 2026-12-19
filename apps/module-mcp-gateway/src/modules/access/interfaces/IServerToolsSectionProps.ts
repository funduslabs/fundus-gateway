import type { IKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import type { useAllServerTools } from "../../../hooks/useAllServerTools.ts";

/** The tools of a server and the kill switches that stop them. */
export interface IServerToolsSectionProps {
  /** The query of the server's tools. */
  readonly tools: ReturnType<typeof useAllServerTools>;
  /** The kill switches in effect for the server and its tools; `undefined` where they cannot be read. */
  readonly killSwitches: readonly IKillSwitch[] | undefined;
}
