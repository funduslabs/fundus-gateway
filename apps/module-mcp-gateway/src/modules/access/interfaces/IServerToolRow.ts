import type { IKillSwitch, ITool } from "@fundusstack/mcp-gateway-sdk";

/** A tool of the server with the kill switch that stops it, if any. */
export interface IServerToolRow {
  /** The tool. */
  readonly tool: ITool;
  /** The kill switch in effect that stops the tool, or `undefined` when none does or none can be read. */
  readonly stop: IKillSwitch | undefined;
}
