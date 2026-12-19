/** The principal of a call: a person or a service account. */
export interface ICallerPrincipal {
  /** `service_account` only when the JWT shows it (`callerOf`); everything else is a person. */
  readonly type: "user" | "service_account";
  /** `sub` of the JWT. */
  readonly id: string;
}
