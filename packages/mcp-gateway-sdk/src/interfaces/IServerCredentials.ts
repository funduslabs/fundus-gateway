import type { components } from "../generated/v1.ts";

/**
 * How the gateway reaches a server's target system (`server-credentials`):
 * the server's id, its credential mode and, for `secret_reference` and
 * `dynamic_secret`, the secret reference and how the credential is sent, for
 * `stored_secret` whether the secret is stored (`isSecretStored`) and how it is
 * sent, for `oauth_per_person` how people connect their accounts (`oauth`).
 * Never a value.
 */
export type IServerCredentials = { readonly id: string } & Readonly<
  components["schemas"]["ServerCredentialsAttributes"]
>;
