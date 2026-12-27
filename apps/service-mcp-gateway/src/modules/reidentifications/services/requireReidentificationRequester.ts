import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { type IRequestError } from "@fundusstack/server-sdk/http";
import { holdsAllTenantPermissions } from "../../../services/holdsAllTenantPermissions.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Fails unless the caller may request a re-identification: whoever holds
 * `mcp-gateway.reidentify_audit`, which only people hold, and
 * `mcp-gateway.read_audit` (`403` `permission_missing`). The route checks
 * it before `Idempotency-Key` too, so a replay never answers a caller who
 * lost the permissions.
 *
 * @param context - The request's context, whose caller is asked about.
 * @returns Success, `403` `permission_missing` naming both permissions, or the error of a failed check.
 */
export async function requireReidentificationRequester(
  context: IRequestContext,
): Promise<IResult<void, IRequestError>> {
  const permitted = await holdsAllTenantPermissions(context, [
    PERMISSIONS.reidentifyAudit,
    PERMISSIONS.readAudit,
  ]);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) {
    return err({
      code: "permission_missing",
      detail: `The permissions ${PERMISSIONS.reidentifyAudit} and ${PERMISSIONS.readAudit} are both needed.`,
    });
  }
  return ok(undefined);
}
