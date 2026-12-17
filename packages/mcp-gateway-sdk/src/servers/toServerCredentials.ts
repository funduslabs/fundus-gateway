import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { ServerCredentials } from "../interfaces/ServerCredentials.ts";

/** Credential modes of a server the client knows. */
const MODES: readonly unknown[] = [
  "none",
  "secret_reference",
  "dynamic_secret",
  "stored_secret",
  "oauth_per_person",
];

/** Injections of a credential the client knows, and `null`. */
const INJECTIONS: readonly unknown[] = ["authorization_bearer", "header", null];

/** Whether a value is text or `null`. */
function isTextOrNull(value: unknown): boolean {
  return value === null || typeof value === "string";
}

/** Whether `oauth` is `null` or an OAuth configuration as the gateway answers it. */
function isOAuth(value: unknown): boolean {
  if (value === null) return true;
  if (typeof value !== "object") return false;
  const oauth = value as Record<string, unknown>;
  return (
    ["issuer", "clientId", "clientSecretReference", "tokenEndpointAuthMethod", "redirectUri"].every((field) =>
      isTextOrNull(oauth[field]),
    ) &&
    (oauth["clientSecretStored"] === undefined || typeof oauth["clientSecretStored"] === "boolean") &&
    (oauth["scopes"] === null ||
      (Array.isArray(oauth["scopes"]) && oauth["scopes"].every((scope) => typeof scope === "string")))
  );
}

/**
 * The credential configuration of a `server-credentials` resource object.
 * Every attribute is checked; anything else is a malformed answer of `operation`.
 * A gateway before stored secrets answers no `secretStored` or
 * `oauth.clientSecretStored`: it stores none.
 */
export function toServerCredentials(value: unknown, operation: string): IResult<ServerCredentials, ApiError> {
  const credentialsResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "server-credentials",
  });
  if (!credentialsResource.isOk) return credentialsResource;
  const credentials = credentialsResource.value;
  if (
    !MODES.includes(credentials.mode) ||
    (credentials.reference !== null && typeof credentials.reference !== "string") ||
    (credentials.secretStored !== undefined && typeof credentials.secretStored !== "boolean") ||
    !INJECTIONS.includes(credentials.injection) ||
    (credentials.headerName !== null && typeof credentials.headerName !== "string") ||
    !isOAuth(credentials.oauth) ||
    (credentials.updatedAt !== null &&
      (typeof credentials.updatedAt !== "string" || Number.isNaN(Date.parse(credentials.updatedAt))))
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const oauth = credentials.oauth as Record<string, unknown> | null;
  return ok({
    ...credentials,
    secretStored: credentials.secretStored ?? false,
    oauth: oauth === null ? null : { ...oauth, clientSecretStored: oauth["clientSecretStored"] ?? false },
  } as unknown as ServerCredentials);
}
