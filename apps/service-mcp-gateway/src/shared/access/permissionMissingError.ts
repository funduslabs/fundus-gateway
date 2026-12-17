import type { RequestError } from "@fundusstack/server";

/**
 * The `403` `permission_missing` of an operation whose check failed
 * (§ 9.8 (7)): the caller holds none of the permissions named.
 */
export function permissionMissingError(permissions: readonly string[]): RequestError {
  const detail =
    permissions.length === 1
      ? `The permission ${permissions[0]} is missing.`
      : `One of the permissions ${permissions.join(", ")} is needed.`;
  return { code: "permission_missing", detail };
}
