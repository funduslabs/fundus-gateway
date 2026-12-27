import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `permission_exists`: the same access is granted to the same subject on the same object already.
 *
 * @returns The request error, without a source.
 */
export function permissionExists(): IRequestError {
  return { code: "permission_exists", detail: "This permission is granted already." };
}
