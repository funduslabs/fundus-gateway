import type { components } from "../generated/v1.ts";

/** How far the caller got in the guided tour (`tours`): the caller's id and the attributes, flat. */
export type ITour = { readonly id: string } & Readonly<
  components["schemas"]["ToursDocument"]["data"]["attributes"]
>;
