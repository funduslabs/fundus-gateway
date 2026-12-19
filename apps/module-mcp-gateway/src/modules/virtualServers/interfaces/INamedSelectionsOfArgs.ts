import type { IServer, IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { IPickedTool } from "./IPickedTool.ts";

/** Everything `namedSelectionsOf` looks at. */
export interface INamedSelectionsOfArgs {
  /** The selected tools, in the order they were picked. */
  readonly toolIds: readonly string[];
  /** The selectable tools by id. */
  readonly selectableTools: ReadonlyMap<string, IPickedTool>;
  /** The tools picked in the form, as they were when picked. */
  readonly picked: ReadonlyMap<string, IPickedTool>;
  /** The virtual server the form changes, if any. */
  readonly initial: IVirtualServer | undefined;
  /** The tenant's servers. */
  readonly servers: readonly IServer[] | undefined;
}
