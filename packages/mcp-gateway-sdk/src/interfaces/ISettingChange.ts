import type { components } from "../generated/v1.ts";

/** One change of the gateway settings (`setting-changes`): who changed what, when, and from which value to which. */
export type ISettingChange = { readonly id: string } & Readonly<
  components["schemas"]["SettingChanges"]["attributes"]
>;
