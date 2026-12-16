import { FundusError } from "@fundusstack/core";

/**
 * The `403` `permission_missing` of an operation whose check failed
 * (§ 9.8 (7)): the caller holds none of the permissions named.
 */
export function permissionMissingError(permissions: readonly string[]): FundusError {
  const detail =
    permissions.length === 1
      ? `The permission ${permissions[0]} is missing.`
      : `One of the permissions ${permissions.join(", ")} is needed.`;
  return new FundusError("permission_missing", detail, { status: 403 });
}
