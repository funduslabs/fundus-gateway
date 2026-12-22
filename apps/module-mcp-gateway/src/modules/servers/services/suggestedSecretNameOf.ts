import type { ICredentialsForm } from "../interfaces/ICredentialsForm.ts";

/**
 * The name a new secret for a server starts with: its prefix as the name of
 * an environment variable, with what the credential is by how it is sent,
 * such as `TEAM_WIKI_TOKEN`.
 * @param prefix The prefix of the server: lowercase letters, digits and `-`.
 * @param injection How the credential is sent.
 * @returns The suggested name.
 */
export function suggestedSecretNameOf(prefix: string, injection: ICredentialsForm["injection"]): string {
  const kind = injection === "header" ? "API_KEY" : "TOKEN";
  return `${prefix.toUpperCase().replaceAll("-", "_")}_${kind}`;
}
