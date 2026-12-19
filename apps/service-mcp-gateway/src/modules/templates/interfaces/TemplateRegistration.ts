import type { templateCredentialModes } from "../../../constants/templateCredentialModes.ts";

/** What a server registered from a template takes from it. */
export interface TemplateRegistration {
  /** The template's URL pattern, filled with the given variables. */
  readonly url: string;
  readonly credentialMode: (typeof templateCredentialModes)[number];
  /** Defaults of the registration. */
  readonly name: string;
  readonly description: string;
  readonly prefix: string;
  /**
   * The template's OAuth setup for an `oauth_per_person` server: a fixed issuer with the URL's placeholders filled, and the scopes;
   * `null` for the other modes.
   */
  readonly oauth: { readonly issuer: string | null; readonly scopes: readonly string[] | null } | null;
  /** The template and the version the server was registered from. */
  readonly template: { readonly id: string; readonly version: number };
}
