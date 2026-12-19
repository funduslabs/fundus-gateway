import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";
import type { IServerCredentials } from "../interfaces/IServerCredentials.ts";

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

/** Whether `oauth` is `null` or an OAuth configuration as the gateway answers it, with or without `isClientSecretStored`. */
function isOAuth(
  value: unknown,
): value is
  | (Omit<NonNullable<IServerCredentials["oauth"]>, "isClientSecretStored"> &
      Partial<Pick<NonNullable<IServerCredentials["oauth"]>, "isClientSecretStored">>)
  | null {
  if (value === null) return true;
  return (
    isRecord(value) &&
    ["issuer", "clientId", "clientSecretReference", "tokenEndpointAuthMethod", "redirectUri"].every((field) =>
      isTextOrNull(value[field]),
    ) &&
    (value["isClientSecretStored"] === undefined || typeof value["isClientSecretStored"] === "boolean") &&
    (value["scopes"] === null ||
      (Array.isArray(value["scopes"]) && value["scopes"].every((scope) => typeof scope === "string")))
  );
}

/** Whether the attributes of a credential configuration hold everything but `isSecretStored` and `oauth`. */
function isServerCredentials(
  credentials: IResourceAttributes,
): credentials is IResourceAttributes & Omit<IServerCredentials, "isSecretStored" | "oauth"> {
  return (
    MODES.includes(credentials.mode) &&
    (credentials.reference === null || typeof credentials.reference === "string") &&
    INJECTIONS.includes(credentials.injection) &&
    (credentials.headerName === null || typeof credentials.headerName === "string") &&
    (credentials.updatedAt === null ||
      (typeof credentials.updatedAt === "string" && !Number.isNaN(Date.parse(credentials.updatedAt))))
  );
}

/**
 * The credential configuration of a `server-credentials` resource object.
 * Every attribute is checked; anything else is a malformed answer of `operation`.
 * A gateway before stored secrets answers no `isSecretStored` or
 * `oauth.isClientSecretStored`: it stores none.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The credential configuration, or `internal` (`502`) for a malformed answer.
 */
export function toServerCredentials(
  value: unknown,
  operation: string,
): IResult<IServerCredentials, ApiError> {
  const credentialsResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation,
    type: "server-credentials",
  });
  if (!credentialsResource.isOk) return credentialsResource;
  const credentials = credentialsResource.value;
  const isSecretStored = credentials.isSecretStored === undefined ? false : credentials.isSecretStored;
  const { oauth } = credentials;
  if (!isServerCredentials(credentials) || typeof isSecretStored !== "boolean" || !isOAuth(oauth)) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({
    ...credentials,
    isSecretStored,
    oauth: oauth === null ? null : { ...oauth, isClientSecretStored: oauth.isClientSecretStored ?? false },
  });
}
