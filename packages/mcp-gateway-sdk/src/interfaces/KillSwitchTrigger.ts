import type { components } from "../openapi/v1.ts";

/** What `killSwitches.trigger` sends: the reason and exactly one target, a server, a tool or a person. */
export type KillSwitchTrigger = { readonly reason: string } & (
  | { readonly serverId: string; readonly toolId?: never; readonly person?: never }
  | { readonly toolId: string; readonly serverId?: never; readonly person?: never }
  | {
      readonly person: Readonly<components["schemas"]["KillSwitchPerson"]>;
      readonly serverId?: never;
      readonly toolId?: never;
    }
);
