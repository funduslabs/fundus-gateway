import { jsonApi } from "../http/jsonApi.ts";
import type { ServerCredentials } from "../interfaces/ServerCredentials.ts";

/** Credential modes of a server the client knows. */
const MODES: readonly unknown[] = ["none", "secret_reference", "dynamic_secret", "oauth_per_person"];

/** Injections of a credential the client knows, and `null`. */
const INJECTIONS: readonly unknown[] = ["authorization_bearer", "header", null];

/**
 * The credential configuration of a `server-credentials` resource object.
 * Every attribute is checked; anything else is a malformed answer of `operation`.
 */
export function toServerCredentials(value: unknown, operation: string): ServerCredentials {
  const credentials = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "server-credentials",
  });
  if (
    !MODES.includes(credentials.mode) ||
    (credentials.reference !== null && typeof credentials.reference !== "string") ||
    !INJECTIONS.includes(credentials.injection) ||
    (credentials.headerName !== null && typeof credentials.headerName !== "string") ||
    (credentials.updatedAt !== null &&
      (typeof credentials.updatedAt !== "string" || Number.isNaN(Date.parse(credentials.updatedAt))))
  ) {
    throw jsonApi.malformedAnswer(operation);
  }
  return credentials as unknown as ServerCredentials;
}
