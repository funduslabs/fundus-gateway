import type { IUnavailableSelection } from "../interfaces/IUnavailableSelection.ts";
import { unavailabilityOf } from "./unavailabilityOf.ts";
import type { IUnavailableSelectionsOfArgs } from "../interfaces/IUnavailableSelectionsOfArgs.ts";

/**
 * The selected tools that cannot be selected anew, with why: the virtual
 * server's tools that are not selectable, then the tools picked here that
 * are gone since.
 * @param args The virtual server, the selectable and gone tools, the servers and the texts.
 * @returns The unavailable selected tools.
 */
export function unavailableSelectionsOf(args: IUnavailableSelectionsOfArgs): IUnavailableSelection[] {
  const { initial, selectableTools, gone, servers, i18n } = args;
  const kept = (initial?.tools ?? []).flatMap((tool): IUnavailableSelection[] =>
    selectableTools.has(tool.toolId)
      ? []
      : [
          {
            toolId: tool.toolId,
            name: tool.name,
            exposedName: tool.exposedName,
            reason:
              unavailabilityOf({ tool, servers }, i18n) ?? i18n.t("pages.virtualServers.status.toolRemoved"),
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
