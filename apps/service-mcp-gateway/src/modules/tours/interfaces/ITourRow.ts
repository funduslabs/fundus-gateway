import type { toursTour } from "../tables/toursTour.ts";

/** How far a person got, as `tours_tour` stores it. */
export type ITourRow = Omit<typeof toursTour.$inferSelect, "tenantId" | "userId">;
