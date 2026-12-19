/** What a kill switch stops: a server, a tool or a person, with how the console names it. */
export type IStopTarget =
  | { readonly scope: "server"; readonly serverId: string; readonly name: string }
  | { readonly scope: "tool"; readonly toolId: string; readonly name: string }
  | {
      readonly scope: "person";
      readonly person: { readonly type: "user" | "service_account"; readonly id: string };
    };
