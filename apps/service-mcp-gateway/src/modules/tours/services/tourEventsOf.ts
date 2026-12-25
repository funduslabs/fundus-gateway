import { TOUR_STEPS } from "@fundusstack/mcp-gateway-contracts";
import type { ITourEvent } from "../interfaces/ITourEvent.ts";
import type { ITourRow } from "../interfaces/ITourRow.ts";

/** The position of a step in the order of its focus. */
function positionOf({ focus, step }: ITourRow): number {
  return TOUR_STEPS[focus].findIndex((known) => known === step);
}

/**
 * Whether a tour that is running now was started, rather than carried on.
 *
 * @param before - Where the person stood, undefined when they never took the tour.
 * @param after - Where they stand now.
 * @returns `true` when it did not run before or has another focus now.
 */
function isStart(before: ITourRow | undefined, after: ITourRow): boolean {
  return after.status === "running" && (before?.status !== "running" || before.focus !== after.focus);
}

/**
 * Whether a tour that is running now goes on where the person had left it.
 *
 * @param before - Where the person stood, undefined when they never took the tour.
 * @param after - Where they stand now.
 * @returns `true` for the same focus and step after `left`.
 */
function isContinuation(before: ITourRow | undefined, after: ITourRow): boolean {
  return before?.status === "left" && before.focus === after.focus && before.step === after.step;
}

/**
 * What a change of a person's tour means for whoever counts tours:
 * `started` (also when somebody continues a tour they had left),
 * `tool_called` for the first own tool call, `step_reached` for a step
 * further on, `left` and `finished`. Going back is no event. None of them
 * names the person.
 *
 * @param before - Where the person stood, undefined when they never took the tour.
 * @param after - Where they stand now.
 * @returns The events in the order in which they happened.
 */
export function tourEventsOf(before: ITourRow | undefined, after: ITourRow): ITourEvent[] {
  const { focus, step, call } = after;
  const data = { focus, step, call };
  if (isStart(before, after)) {
    return [
      { type: "mcp-gateway.tour.started", data: { ...data, isContinued: isContinuation(before, after) } },
    ];
  }
  if (before?.status !== "running") return [];
  const happened = [
    { type: "mcp-gateway.tour.tool_called", hasHappened: before.call === "none" && call !== "none" },
    { type: "mcp-gateway.tour.step_reached", hasHappened: positionOf(after) > positionOf(before) },
    { type: "mcp-gateway.tour.left", hasHappened: after.status === "left" },
    { type: "mcp-gateway.tour.finished", hasHappened: after.status === "finished" },
  ] as const;
  return happened.filter(({ hasHappened }) => hasHappened).map(({ type }) => ({ type, data }));
}
