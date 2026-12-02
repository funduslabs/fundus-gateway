/**
 * Who receives a grant: a user, service account or team. Only a team grant
 * may reach the members of its subteams (`includeSubteams`, default `false`).
 */
export type PermissionSubject =
  | { readonly type: "team"; readonly id: string; readonly includeSubteams?: boolean }
  | { readonly type: "user" | "service_account"; readonly id: string; readonly includeSubteams?: false };
