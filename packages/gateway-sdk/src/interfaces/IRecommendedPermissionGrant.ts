import type { components } from "../generated/v1.ts";

/** An accepted recommendation and the users and teams it is granted to. */
export type IRecommendedPermissionGrant = Readonly<
  components["schemas"]["RecommendedPermissionApplicationsDocument"]["data"]["attributes"]["grants"][number]
>;
