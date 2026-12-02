import type { Actor } from "@funduslabs/core";

/** Grants on tools of one server, made inside another module's state change (`recordToolGrants`). */
export interface ToolGrantInput {
  /** The server of every tool. */
  readonly serverId: string;
  /** Who grants. */
  readonly actor: Actor & { readonly type: "user" | "service_account" };
  /** `call` on one tool for one user, service account or team. */
  readonly grants: readonly {
    readonly toolId: string;
    readonly subject: {
      readonly type: "user" | "service_account" | "team";
      readonly id: string;
      readonly includeSubteams?: boolean;
    };
  }[];
}
