import type { ICallableTool } from "./ICallableTool.ts";

/** What `toolRefusalOf` needs. */
export interface IToolRefusalOfArgs {
  /** The name the client called the tool by, used in the messages. */
  readonly exposedName: string;
  /** The tool and server IDs the virtual server selected. */
  readonly selected: { readonly toolId: string; readonly serverId: string };
  /** The stored tool with its status, pin, server status and last check. */
  readonly tool: ICallableTool;
  /** The time a server's last full listing must be later than; undefined skips the freshness check. */
  readonly checkedBefore?: Date;
}
