/** Who `permissions.checkTool` asks about: a user or a service account. */
export interface IToolPermissionSubject {
  /** `user` or `service_account`. */
  readonly type: "user" | "service_account";
  /** The user (`usr_…`) or service account (`sac_…`). */
  readonly id: string;
}
