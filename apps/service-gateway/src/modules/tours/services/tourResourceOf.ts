import type { ITourResource } from "../interfaces/ITourResource.ts";
import type { ITourRow } from "../interfaces/ITourRow.ts";

/**
 * Turns how far a person got into their `tours` resource.
 *
 * @param userId - The platform's id of the person, which is the resource's.
 * @param tour - Where they stand, undefined when they never started the tour.
 * @returns The resource.
 */
export function tourResourceOf(userId: string, tour: ITourRow | undefined): ITourResource {
  return {
    type: "tours",
    id: userId,
    attributes: tour ?? { status: "not_started", focus: null, step: null, call: "none" },
  };
}
