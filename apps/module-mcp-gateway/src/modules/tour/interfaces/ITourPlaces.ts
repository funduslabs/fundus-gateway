import type { ITourPlace, IVersionedTour } from "@fundusstack/mcp-gateway-sdk";
import type { ITourPosition } from "./ITourPosition.ts";

/** Where a person stands in the tour, and how to store another place. */
export interface ITourPlaces {
  /** How far they got, undefined until it is read. */
  readonly tour: IVersionedTour | undefined;
  /** Their position among the steps they are shown; undefined before the first start. */
  readonly position: ITourPosition | undefined;
  /** Whether the tour could not be read. */
  readonly isUnreadable: boolean;
  /** Whether a place is being stored. */
  readonly isSaving: boolean;
  /** Whether the last place could not be stored. */
  readonly hasFailed: boolean;
  /** The place a number of steps on from here, with a status; undefined where there is no step. */
  readonly placeAt: (status: ITourPlace["status"], by?: number) => ITourPlace | undefined;
  /** Stores a place, one at a time, and calls `onSaved` once it is stored. */
  readonly save: (place: ITourPlace | undefined, onSaved: (place: ITourPlace) => void) => void;
  /** Reads the tour again. */
  readonly refetch: () => void;
}
