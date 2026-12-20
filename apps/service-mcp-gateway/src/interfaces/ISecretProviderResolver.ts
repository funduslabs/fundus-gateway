import type { ISecretResolver } from "@fundusstack/secrets";

/** The client of the secret provider, with its connections to close. */
export interface ISecretProviderResolver extends ISecretResolver {
  /** Closes the connections to the provider once their requests have finished. */
  readonly close: () => Promise<void>;
}
