import { FundusError } from "@fundusstack/core";

/** `409` `permission_exists`: the same access is granted to the same subject on the same object already. */
export function permissionExists(): FundusError {
  return new FundusError("permission_exists", "This permission is granted already.", { status: 409 });
}
