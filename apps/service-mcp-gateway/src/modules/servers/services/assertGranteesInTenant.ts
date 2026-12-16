import { FundusError } from "@fundusstack/core";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { productPlatformClientOf } from "../../../shared/clients/platform/productPlatformClientOf.ts";
import type { Grantee } from "../interfaces/Grantee.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/** Checks per request of the platform's evaluations. */
const CHECKS_PER_REQUEST = 500;

/**
 * Fails with `422` `grantee_unknown` at the first grantee that is not a
 * user or team of the caller's tenant, asked of the platform's
 * authorisation API before anything is written, with the gateway's own
 * credential (a question about another subject than the caller): a check
 * on an object of another tenant is never allowed, so a missing and a
 * foreign grantee look the same and nothing of other tenants is revealed.
 */
export async function assertGranteesInTenant(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "platformCredentials">,
  grantees: readonly { readonly grantee: Grantee; readonly pointer: string }[],
): Promise<void> {
  const { authz } = productPlatformClientOf(context);
  for (let start = 0; start < grantees.length; start += CHECKS_PER_REQUEST) {
    const batch = grantees.slice(start, start + CHECKS_PER_REQUEST);
    const allowed = valueOf(
      await authz.evaluate({
        checks: batch.map(({ grantee }) => ({
          resource: `${grantee.type}:${grantee.id}`,
          permission: "tenant",
          subject: `tenant:${context.caller.tenantId}`,
        })),
        consistency: { kind: "full" },
      }),
    );
    const unknown = batch.find((_grantee, index) => allowed[index] !== true);
    if (unknown !== undefined) {
      throw new FundusError("grantee_unknown", "The grantee is not a user or team of the organisation.", {
        status: 422,
        details: { source: { pointer: unknown.pointer } },
      });
    }
  }
}
