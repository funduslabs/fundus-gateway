import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { holdsUseAndAnyTenantPermission } from "../../../services/holdsUseAndAnyTenantPermission.ts";

/**
 * Fails with `403` unless the caller may read the settings and their changes: `mcp-gateway.use`, the operations'
 * permission, and `mcp-gateway.manage_settings` or, for auditors, `mcp-gateway.read_audit` (.docs/api.md rule 4).
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @returns Ok when the caller may read them, the `403`, or the error of the permission check.
 */
export async function requireSettingsReader(context: IRequestContext): Promise<IResult<void, IRequestError>> {
  const permissions = [PERMISSIONS.manageSettings, PERMISSIONS.readAudit];
  const readable = await holdsUseAndAnyTenantPermission(context, permissions);
  if (!readable.isOk) return readable;
  return readable.value ? ok(undefined) : err(permissionMissingError(permissions));
}
