import type { components } from "../generated/v1.ts";

/** Where the caller stands in the guided tour from now on, always as a whole (`tour.update`). */
export type ITourPlace = Readonly<components["schemas"]["ToursUpdateDocument"]["data"]["attributes"]>;
