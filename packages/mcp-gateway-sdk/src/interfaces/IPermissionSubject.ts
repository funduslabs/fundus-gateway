/**
 * Who receives a grant: a user, service account or team. Only a team grant
 * may reach the members of its subteams (`shouldIncludeSubteams`, default `false`).
 */
export type IPermissionSubject =
  | { readonly type: "team"; readonly id: string; readonly shouldIncludeSubteams?: boolean }
  | {
      readonly type: "user" | "service_account";
      readonly id: string;
      readonly shouldIncludeSubteams?: false;
    };
