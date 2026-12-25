import type { IVersionedTour } from "@fundusstack/mcp-gateway-sdk";
import type { PlatformPermissions } from "@fundusstack/module-sdk";
import type { ITourPosition } from "../interfaces/ITourPosition.ts";
import { tourStepsOf } from "./tourStepsOf.ts";

/**
 * Where a person is in the tour. A step they may no longer see, after their
 * role changed, counts as the first one.
 * @param tour How far they got, as the service stored it.
 * @param granted Their tenant-wide permissions.
 * @returns The position, or undefined when they never started a tour.
 */
export function tourPositionOf(
  tour: IVersionedTour | undefined,
  granted: PlatformPermissions,
): ITourPosition | undefined {
  if (tour === undefined || tour.focus === null || tour.step === null) return undefined;
  const steps = tourStepsOf(tour.focus, granted);
  const index = Math.max(steps.indexOf(tour.step), 0);
  return { focus: tour.focus, step: steps[index] ?? tour.step, call: tour.call, steps, index };
}
