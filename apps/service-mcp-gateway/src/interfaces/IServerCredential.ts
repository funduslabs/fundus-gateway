import type { CREDENTIAL_INJECTIONS } from "../constants/CREDENTIAL_INJECTIONS.ts";

/** The configured credential of a server: where its secret is and how to send it, never a value. */
export interface IServerCredential {
  /** The secret reference (`vault://…`, `azkv://…`) of a `secret_reference` or `dynamic_secret` server; `null` for a stored secret. */
  readonly reference: string | null;
  /**
   * The secret of a `stored_secret` server, encrypted with the data key of
   * its tenant (`storedSecretBindingOf`); `null` for a reference.
   */
  readonly ciphertext: string | null;
  /** How the value is sent. */
  readonly injection: (typeof CREDENTIAL_INJECTIONS)[number];
  /** The header of `header` injection; `null` for `authorization_bearer`. */
  readonly headerName: string | null;
}
