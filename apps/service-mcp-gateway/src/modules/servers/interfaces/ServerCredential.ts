import type { credentialInjections } from "../serverConstants.ts";

/** The configured credential of a server: what to resolve and how to send it, never a value. */
export interface ServerCredential {
  /** The secret reference (`vault://…`, `azkv://…`). */
  readonly reference: string;
  /** How the resolved value is sent. */
  readonly injection: (typeof credentialInjections)[number];
  /** The header of `header` injection; `null` for `authorization_bearer`. */
  readonly headerName: string | null;
}
