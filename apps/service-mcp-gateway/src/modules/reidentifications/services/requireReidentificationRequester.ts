import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { type RequestError } from "@fundusstack/server";
import { holdsAllTenantPermissions } from "../../../services/holdsAllTenantPermissions.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";

/**
 * Fails unless the caller may request a re-identification: whoever holds
 * `mcp-gateway.reidentify_audit`, which only people hold, and
 * `mcp-gateway.read_audit` (`403` `permission_missing`). The route checks
 * it before `Idempotency-Key` too, so a replay never answers a caller who
 * lost the permissions.
 */
export async function requireReidentificationRequester(
  context: RequestContext,
): Promise<IResult<void, RequestError>> {
  const permitted = await holdsAllTenantPermissions(context, [
    permissions.reidentifyAudit,
    permissions.readAudit,
  ]);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) {
    return err({
      code: "permission_missing",
      detail: `The permissions ${permissions.reidentifyAudit} and ${permissions.readAudit} are both needed.`,
    });
  }
  return ok(undefined);
}
