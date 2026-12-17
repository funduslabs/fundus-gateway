import { err, type IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { productPlatformClientOf } from "../clients/platform/productPlatformClientOf.ts";
import { requestErrorOfStack } from "../results/requestErrorOfStack.ts";
import type { RequestContext } from "../interfaces/RequestContext.ts";

/**
 * Whether a user, service account or team belongs to the caller's
 * organisation, asked of SpiceDB (`<type>:<id>#tenant@tenant:<tenantId>`)
 * fully consistent with the gateway's credential: the platform refuses a
 * relationship to a subject outside the tenant, so a grant to one, or a
 * kill switch on one, would never take effect.
 */
export async function isSubjectInTenant(
  context: RequestContext,
  subject: { readonly type: string; readonly id: string },
): Promise<IResult<boolean, RequestError>> {
  const inTenant = await productPlatformClientOf(context).authz.check({
    resource: `${subject.type}:${subject.id}`,
    permission: "tenant",
    subject: `tenant:${context.caller.tenantId}`,
    consistency: { kind: "full" },
  });
  return inTenant.isOk ? inTenant : err(requestErrorOfStack(inTenant.error));
}
