import { err, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { productPlatformClientOf } from "./productPlatformClientOf.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";

/**
 * Whether a user, service account or team belongs to the caller's
 * organisation, asked of SpiceDB (`<type>:<id>#tenant@tenant:<tenantId>`)
 * fully consistent with the gateway's credential: the platform refuses a
 * relationship to a subject outside the tenant, so a grant to one, or a
 * kill switch on one, would never take effect.
 *
 * @param context - The request context: the caller's tenant and the gateway's platform access.
 * @param subject - The subject's SpiceDB type and ID.
 * @returns Whether the subject belongs to the tenant, or the error of a failed check.
 */
export async function isSubjectInTenant(
  context: IRequestContext,
  subject: { readonly type: string; readonly id: string },
): Promise<IResult<boolean, IRequestError>> {
  const inTenant = await productPlatformClientOf(context).authz.check({
    resource: `${subject.type}:${subject.id}`,
    permission: "tenant",
    subject: `tenant:${context.caller.tenantId}`,
    consistency: { kind: "full" },
  });
  return inTenant.isOk ? inTenant : err(requestErrorOfStack(inTenant.error));
}
