/** What a kill switch stops, resolved from the tenant-filtered records or the request. */
export type IKillSwitchTarget =
  | { readonly scope: "server"; readonly serverId: string }
  | { readonly scope: "tool"; readonly serverId: string; readonly toolId: string }
  | {
      readonly scope: "person";
      readonly person: { readonly type: "user" | "service_account"; readonly id: string };
    };
