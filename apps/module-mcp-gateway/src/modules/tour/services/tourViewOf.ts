import type { IVersionedTour } from "@fundusstack/mcp-gateway-sdk";
import type { ITourCardState } from "../interfaces/ITourCardState.ts";
import type { ITourView } from "../interfaces/ITourView.ts";

/**
 * What the card of the tour shows. A running tour is shown on every page,
 * also after a reload; everything else only when the person asked for it.
 * @param tour How far the person got, undefined until it is read.
 * @param asked What the person asked for: nothing, the tour, another focus or its end.
 * @param hasFailed Whether the tour could not be read.
 * @returns What the card shows.
 */
export function tourViewOf(
  tour: IVersionedTour | undefined,
  asked: ITourCardState["asked"],
  hasFailed: boolean,
): ITourView {
  if (asked === "choice") return "start";
  if (tour?.status === "running") return "step";
  if (asked === "none") return "none";
  if (tour === undefined) return hasFailed ? "failed" : "none";
  if (asked === "finished") return "finished";
  return tour.status === "left" ? "resume" : "start";
}
