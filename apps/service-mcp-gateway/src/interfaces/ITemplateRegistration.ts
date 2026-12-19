import type { TEMPLATE_CREDENTIAL_MODES } from "../constants/TEMPLATE_CREDENTIAL_MODES.ts";

/** What a server registered from a template takes from it. */
export interface ITemplateRegistration {
  /** The template's URL pattern, filled with the given variables. */
  readonly url: string;
  /** How the server gets its credential, as the template prescribes. */
  readonly credentialMode: (typeof TEMPLATE_CREDENTIAL_MODES)[number];
  /** Defaults of the registration. */
  readonly name: string;
  /** The default description: the template's English one. */
  readonly description: string;
  /** The default prefix of the exposed names of the server's tools and prompts. */
  readonly prefix: string;
  /**
   * The template's OAuth setup for an `oauth_per_person` server: a fixed issuer with the URL's placeholders filled, and the scopes;
   * `null` for the other modes.
   */
  readonly oauth: { readonly issuer: string | null; readonly scopes: readonly string[] | null } | null;
  /** The template and the version the server was registered from. */
  readonly template: { readonly id: string; readonly version: number };
}
