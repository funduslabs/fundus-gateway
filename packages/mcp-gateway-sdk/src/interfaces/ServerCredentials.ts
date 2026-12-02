import type { components } from "../openapi/v1.ts";

/**
 * How the gateway reaches a server's target system (`server-credentials`):
 * the server's id, its credential mode and, for `secret_reference` and
 * `dynamic_secret`, the secret reference and how the credential is sent. Never a value.
 */
export type ServerCredentials = { readonly id: string } & Readonly<
  components["schemas"]["ServerCredentialsAttributes"]
>;
