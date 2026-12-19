import type { IServer, IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IPickedTool } from "./IPickedTool.ts";

/** Everything `unavailableSelectionsOf` looks at. */
export interface IUnavailableSelectionsOfArgs {
  /** The virtual server the form changes, if any. */
  readonly initial: IVirtualServer | undefined;
  /** The selectable tools by id. */
  readonly selectableTools: ReadonlyMap<string, IPickedTool>;
  /** Tools picked in the form that are no longer selectable. */
  readonly gone: readonly IPickedTool[];
  /** The tenant's servers. */
  readonly servers: readonly IServer[];
  /** The console's texts. */
  readonly i18n: IConsoleI18n;
}
