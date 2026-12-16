import { productPlatformClientOf } from "../clients/platform/productPlatformClientOf.ts";
import type { RequestContext } from "../interfaces/RequestContext.ts";
import { valueOf } from "../results/valueOf.ts";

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
): Promise<boolean> {
  const inTenant = await productPlatformClientOf(context).authz.check({
    resource: `${subject.type}:${subject.id}`,
    permission: "tenant",
    subject: `tenant:${context.caller.tenantId}`,
    consistency: { kind: "full" },
  });
  return valueOf(inTenant);
}
