import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";

/**
 * Fails with `403` unless the caller is a person who may use the gateway:
 * the tour leads through the console, which service accounts never see.
 *
 * @param context - The request, with the caller whose permission is checked.
 * @returns The platform's id of the person, or the `403` or the error of the permission check.
 */
export async function requireTourist(context: IRequestContext): Promise<IResult<string, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const { principal } = context.caller;
  if (principal.type === "user") return ok(principal.id);
  return err({ code: "forbidden", detail: "Only people take the guided tour." });
}
