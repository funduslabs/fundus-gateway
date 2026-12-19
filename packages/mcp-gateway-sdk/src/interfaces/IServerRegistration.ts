import type { components } from "../generated/v1.ts";

/**
 * What `servers.create` sends: either a server given directly (name, URL,
 * prefix, owner, credential mode and an optional description), or the
 * owner and a catalog `template` with its URL variables, which gives the
 * URL and credential mode; the two cannot be mixed.
 */
export type IServerRegistration =
  | Readonly<components["schemas"]["ServerRegistrationAttributes"] & { readonly template?: never }>
  | Readonly<
      components["schemas"]["ServerTemplateRegistrationAttributes"] & {
        readonly url?: never;
        readonly credentialMode?: never;
      }
    >;
