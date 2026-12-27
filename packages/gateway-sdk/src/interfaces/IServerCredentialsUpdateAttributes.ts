import type { components } from "../generated/v1.ts";

/** The attributes of the body of `PATCH /v1/servers/{id}/credentials`. */
export type IServerCredentialsUpdateAttributes =
  components["schemas"]["ServerCredentialsUpdateDocument"] extends {
    readonly data: { readonly attributes: infer TAttributes };
  }
    ? TAttributes
    : never;
