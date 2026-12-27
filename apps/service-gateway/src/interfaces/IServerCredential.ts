import type { CREDENTIAL_INJECTIONS } from "../constants/CREDENTIAL_INJECTIONS.ts";

/** The configured credential of a server: which platform secret holds it and how to send it, never a value. */
export interface IServerCredential {
  /** The reference of the platform secret, `secret://<folder>/<NAME>`. */
  readonly reference: string;
  /** How the value is sent. */
  readonly injection: (typeof CREDENTIAL_INJECTIONS)[number];
  /** The header of `header` injection; `null` for `authorization_bearer`. */
  readonly headerName: string | null;
}
