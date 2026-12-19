import type { IServer, IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { PickedTool } from "../interfaces/PickedTool.ts";
import type { UnavailableSelection } from "../interfaces/UnavailableSelection.ts";
import { unavailabilityOf } from "./unavailabilityOf.ts";

/** Everything `unavailableSelectionsOf` looks at. */
interface IUnavailableSelectionsArgs {
  /** The virtual server the form changes, if any. */
  readonly initial: IVirtualServer | undefined;
  /** The selectable tools by id. */
  readonly selectableTools: ReadonlyMap<string, PickedTool>;
  /** Tools picked in the form that are no longer selectable. */
  readonly gone: readonly PickedTool[];
  /** The tenant's servers. */
  readonly servers: readonly IServer[];
  /** The console's texts. */
  readonly i18n: IConsoleI18n;
}

/**
 * The selected tools that cannot be selected anew, with why: the virtual
 * server's tools that are not selectable, then the tools picked here that
 * are gone since.
 * @param args The virtual server, the selectable and gone tools, the servers and the texts.
 * @returns The unavailable selected tools.
 */
export function unavailableSelectionsOf(args: IUnavailableSelectionsArgs): UnavailableSelection[] {
  const { initial, selectableTools, gone, servers, i18n } = args;
  const kept = (initial?.tools ?? []).flatMap((tool): UnavailableSelection[] =>
    selectableTools.has(tool.toolId)
      ? []
      : [
          {
            toolId: tool.toolId,
            name: tool.name,
            exposedName: tool.exposedName,
            reason:
              unavailabilityOf(tool, servers, i18n) ?? i18n.t("pages.virtualServers.status.toolRemoved"),
          },
        ],
  );
  return kept.concat(
    gone.map((tool) => ({
      toolId: tool.toolId,
      name: tool.name,
      exposedName: tool.exposedName,
      reason: i18n.t("pages.virtualServers.form.pickGone"),
    })),
  );
}
