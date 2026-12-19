/**
 * Who receives a grant: a user, service account or team. Only a team grant
 * may reach the members of its subteams (`includeSubteams`, default `false`).
 */
export type IPermissionSubject =
  | { readonly type: "team"; readonly id: string; readonly includeSubteams?: boolean } // oxlint-disable-line fundus/names -- API attribute, renamed with the API (FUN-262)
  | { readonly type: "user" | "service_account"; readonly id: string; readonly includeSubteams?: false }; // oxlint-disable-line fundus/names -- API attribute, renamed with the API (FUN-262)
