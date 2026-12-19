/** Grants on tools of one server, made inside another module's state change (`recordToolGrants`). */
export interface IRecordToolGrantsArgs {
  /** The server of every tool. */
  readonly serverId: string;
  /** Who grants. */
  readonly actor: { readonly type: "user" | "service_account"; readonly id: string };
  /** `call` on one tool for one user, service account or team. */
  readonly grants: readonly {
    readonly toolId: string;
    readonly subject: {
      readonly type: "user" | "service_account" | "team";
      readonly id: string;
      readonly includeSubteams?: boolean; // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
    };
  }[];
}
