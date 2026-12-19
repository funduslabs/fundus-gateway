import type { IServerOAuthChanges } from "./IServerOAuthChanges.ts";

/**
 * A server's whole new credential configuration for
 * `servers.updateCredentials`: a secret reference (`vault://…`, `azkv://…`)
 * sent as `Authorization: Bearer`, or in a named header, or
 * `{ reference: null }`, which removes it; for a `stored_secret` server the
 * secret itself in the same way, or `{ secret: null }` (the gateway stores it
 * encrypted and never answers it); for an `oauth_per_person`
 * server its OAuth configuration, or `{ oauth: null }`, which goes back to
 * discovery and registration.
 */
export type IServerCredentialsChanges =
  | { readonly reference: null }
  | { readonly reference: string; readonly injection: "authorization_bearer" }
  | { readonly reference: string; readonly injection: "header"; readonly headerName: string }
  | { readonly secret: null }
  | { readonly secret: string; readonly injection: "authorization_bearer" }
  | { readonly secret: string; readonly injection: "header"; readonly headerName: string }
  | { readonly oauth: IServerOAuthChanges | null };
