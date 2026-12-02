import type { templateCredentialModes } from "../templateConstants.ts";

/** What a server registered from a template takes from it. */
export interface TemplateRegistration {
  /** The template's URL pattern, filled with the given variables. */
  readonly url: string;
  readonly credentialMode: (typeof templateCredentialModes)[number];
  /** Defaults of the registration. */
  readonly name: string;
  readonly description: string;
  readonly prefix: string;
  /** The template and the version the server was registered from. */
  readonly template: { readonly id: string; readonly version: number };
}
