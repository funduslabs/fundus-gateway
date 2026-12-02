/**
 * A server's whole new credential configuration for
 * `servers.updateCredentials`: a secret reference (`vault://…`, `azkv://…`)
 * sent as `Authorization: Bearer`, or in a named header, or
 * `{ reference: null }`, which removes it.
 */
export type ServerCredentialsChanges =
  | { readonly reference: null }
  | { readonly reference: string; readonly injection: "authorization_bearer" }
  | { readonly reference: string; readonly injection: "header"; readonly headerName: string };
