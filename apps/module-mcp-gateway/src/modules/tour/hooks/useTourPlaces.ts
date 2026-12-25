import type { ITourPlace } from "@fundusstack/mcp-gateway-sdk";
import { useTour } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import type { ITourPlaces } from "../interfaces/ITourPlaces.ts";
import { tourPositionOf } from "../services/tourPositionOf.ts";
import { useSaveTour } from "./useSaveTour.ts";

/**
 * Where the person stands in the tour, kept by the service for them alone.
 * @returns The place and how to store another one.
 */
export function useTourPlaces(): ITourPlaces {
  const { permissions } = usePlatform();
  const tour = useTour();
  const save = useSaveTour();
  const position = tourPositionOf(tour.data, permissions);
  return {
    tour: tour.data,
    position,
    isUnreadable: tour.isError,
    isSaving: save.isPending,
    hasFailed: save.isError,
    placeAt: (status, by = 0) => {
      const step = position?.steps[position.index + by];
      if (position === undefined || step === undefined) return undefined;
      return { status, focus: position.focus, step, call: position.call };
    },
    save: (place: ITourPlace | undefined, onSaved) => {
      if (tour.data === undefined || place === undefined || save.isPending) return;
      save.mutate({ tour: tour.data, place }, { onSuccess: () => onSaved(place) });
    },
    refetch: () => void tour.refetch(),
  };
}
