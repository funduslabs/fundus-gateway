import type { components } from "../generated/v1.ts";

/** The resource object of the document that triggers a kill switch (`POST /v1/kill-switches`). */
export type IKillSwitchesCreateData = components["schemas"]["KillSwitchesCreateDocument"] extends {
  readonly data: infer TData;
}
  ? TData
  : never;
