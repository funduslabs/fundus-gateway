import type { components } from "../generated/v1.ts";

/**
 * Whether a person or agent may call a tool now, and why not
 * (`getToolPermissionCheck`): `isAllowed` is what the gateway enforces.
 */
export type IToolPermissionCheck = Readonly<
  components["schemas"]["ToolPermissionChecksDocument"]["data"]["attributes"]
> & {
  /** The tool asked about. */
  readonly toolId: string;
};
