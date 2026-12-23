import type { ITool, IVirtualServer } from "@fundusstack/mcp-gateway-sdk";

/** A tool of the virtual server as the table shows it. */
export interface IToolRow {
  /** The tool as the virtual server selects it. */
  readonly tool: IVirtualServer["tools"][number];
  /** The name of its server; empty when the server is gone. */
  readonly serverName: string;
  /** Why clients do not see it; `undefined` when it is available. */
  readonly unavailable: string | undefined;
  /** Its definition as its approved server lists it; `undefined` when it could not be read. */
  readonly definition: ITool | undefined;
  /** Whether it could not be checked that the tool is served. */
  readonly isUnknown: boolean;
}
