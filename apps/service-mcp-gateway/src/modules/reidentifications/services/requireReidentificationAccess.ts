import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { canReidentify } from "./canReidentify.ts";

/**
 * Fails with `403` `permission_missing` unless the caller takes part in
 * re-identifications (`canReidentify`), before any re-identification is
 * looked up (policy § 9.8 (7)).
 *
 * @param context - The request's context, whose caller is asked about.
 * @returns Success, `403` `permission_missing` naming both permissions, or the error of a failed check.
 */
export async function requireReidentificationAccess(
  context: IRequestContext,
): Promise<IResult<void, IRequestError>> {
  const permitted = await canReidentify(context);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) {
    return err(permissionMissingError([PERMISSIONS.reidentifyAudit, PERMISSIONS.readAudit]));
  }
  return ok(undefined);
}
