/** The principal to name. */
export interface IPrincipalNameProps {
  /** A server owner, an approval's requester or approver, a grant's subject: `user`, `team`, `service_account` or `system`. */
  readonly principal: { readonly type: string; readonly id: string };
}
