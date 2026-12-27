import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The `403` `permission_missing` of an operation whose check failed
 * (§ 9.8 (7)): the caller holds none of the permissions named.
 *
 * @param permissions - The permissions of which the caller needs one.
 * @returns The `permission_missing` request error naming the permissions.
 */
export function permissionMissingError(permissions: readonly string[]): IRequestError {
  const detail =
    permissions.length === 1
      ? `The permission ${permissions[0]} is missing.`
      : `One of the permissions ${permissions.join(", ")} is needed.`;
  return { code: "permission_missing", detail };
}
