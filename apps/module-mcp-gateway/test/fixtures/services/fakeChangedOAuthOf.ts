import type { IServerCredentials } from "@fundusstack/mcp-gateway-sdk";
import { discoveredOAuth } from "../constants/discoveredOAuth.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNow } from "./fakeNow.ts";

/**
 * The credentials of an `oauth_per_person` server with the OAuth
 * configuration a write document asks for: it replaces the whole one, and
 * what it leaves out is discovered or registered.
 * @param current The credentials before.
 * @param attributes The attributes of the document.
 * @returns The changed credentials, or the refusal the service answers.
 */
export function fakeChangedOAuthOf(
  current: IServerCredentials,
  attributes: Record<string, unknown>,
): IServerCredentials | Response {
  if (attributes["oauth"] === undefined) return fakeFailure(409, "credentials_not_configurable");
  const oauth = { ...discoveredOAuth, ...attributes["oauth"] };
  if (oauth.clientSecretReference !== null && oauth.issuer === null)
    return fakeFailure(400, "invalid_request", "/data/attributes/oauth/issuer");
  if (oauth.clientSecretReference === "secret://finance/LEDGER_TOKEN")
    return fakeFailure(403, "permission_missing", "/data/attributes/oauth/clientSecretReference");
  return { ...current, oauth, updatedAt: fakeNow() };
}
