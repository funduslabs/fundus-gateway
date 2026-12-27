import type { ICredentialsForm } from "../interfaces/ICredentialsForm.ts";

/** What a secret of a server is, by how the gateway uses it. */
const KINDS = {
  authorization_bearer: "TOKEN",
  header: "API_KEY",
  oauth_client: "CLIENT_SECRET",
} as const satisfies Readonly<Record<ICredentialsForm["injection"] | "oauth_client", string>>;

/**
 * The name a new secret for a server starts with: its prefix as the name of
 * an environment variable, with what the secret is by how it is used, such
 * as `TEAM_WIKI_TOKEN`.
 * @param prefix The prefix of the server: lowercase letters, digits and `-`.
 * @param use How a credential is sent, or `oauth_client` for the secret of its OAuth client.
 * @returns The suggested name.
 */
export function suggestedSecretNameOf(prefix: string, use: keyof typeof KINDS): string {
  return `${prefix.toUpperCase().replaceAll("-", "_")}_${KINDS[use]}`;
}
