import type { components } from "../generated/v1.ts";

/** A recommended permission of a server's template (`recommended-permissions`), resolved against its tools. */
export type IRecommendedPermission = { readonly id: string } & Readonly<
  components["schemas"]["RecommendedPermissions"]["attributes"]
>;
