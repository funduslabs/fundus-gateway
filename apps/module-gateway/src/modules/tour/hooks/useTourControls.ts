import { usePlatform, useRequestedAction } from "@fundusstack/module-sdk";
import { TOUR_ACTION } from "../constants/TOUR_ACTION.ts";
import type { ITourControls } from "../interfaces/ITourControls.ts";
import { firstPlaceOf } from "../services/firstPlaceOf.ts";
import { tourViewOf } from "../services/tourViewOf.ts";
import { useTourCard } from "./useTourCard.ts";
import { useTourPlaces } from "./useTourPlaces.ts";
import { useTourWays } from "./useTourWays.ts";

/**
 * The guided tour and what the person can do with it. Starting it again
 * while it runs changes nothing. Every way on is stored first and opens the
 * page of the step then, so the card never promises a place that is not kept.
 * @returns The tour and its controls.
 */
export function useTourControls(): ITourControls {
  const { permissions } = usePlatform();
  const places = useTourPlaces();
  const { asked, hasMoved, show, close } = useTourCard();
  const ways = useTourWays({ show, close });
  useRequestedAction(TOUR_ACTION, () => show("tour"));
  const { position, isSaving, hasFailed, placeAt, save } = places;
  return {
    view: tourViewOf(places.tour, asked, places.isUnreadable),
    position,
    isSaving,
    hasFailed,
    hasMoved,
    start: (focus) => save(firstPlaceOf(focus, permissions), ways.begun),
    resume: () => save(placeAt("running"), ways.begun),
    move: (by) => save(placeAt("running", by), (place) => ways.moved(place, by, position?.step)),
    recordCall: (call) => {
      const place = placeAt("running");
      if (place !== undefined) save({ ...place, call }, () => undefined);
    },
    leave: () => save(placeAt("left"), ways.left),
    finish: () => save(placeAt("finished"), ways.finished),
    choose: () => show("choice"),
    close,
    retry: places.refetch,
  };
}
