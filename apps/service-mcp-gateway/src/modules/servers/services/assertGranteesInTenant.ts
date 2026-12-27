import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { productPlatformClientOf } from "../../../services/productPlatformClientOf.ts";
import type { IGrantee } from "../interfaces/IGrantee.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/** Checks per request of the platform's evaluations. */
const CHECKS_PER_REQUEST = 500;

/**
 * Fails with `422` `grantee_unknown` at the first grantee that is not a
 * user or team of the caller's tenant, asked of the platform's
 * authorisation API before anything is written, with the gateway's own
 * credential (a question about another subject than the caller): a check
 * on an object of another tenant is never allowed, so a missing and a
 * foreign grantee look the same and nothing of other tenants is revealed.
 *
 * @param context - The request, with the caller's tenant and the gateway's own platform credential.
 * @param grantees - The users and teams to check, each with the JSON pointer an error names.
 * @returns Nothing when all are in the tenant, else `422` `grantee_unknown` or the platform's error.
 */
export async function assertGranteesInTenant(
  context: Pick<IRequestContext, "config" | "platform" | "caller" | "serviceCredentials">,
  grantees: readonly { readonly grantee: IGrantee; readonly pointer: string }[],
): Promise<IResult<void, IRequestError>> {
  const { authz } = productPlatformClientOf(context);
  for (let start = 0; start < grantees.length; start += CHECKS_PER_REQUEST) {
    const batch = grantees.slice(start, start + CHECKS_PER_REQUEST);
    const allowed = await authz.evaluate({
      checks: batch.map(({ grantee }) => ({
        resource: `${grantee.type}:${grantee.id}`,
        permission: "tenant",
        subject: `tenant:${context.caller.tenantId}`,
      })),
      consistency: { kind: "full" },
    });
    if (!allowed.isOk) return err(requestErrorOfStack(allowed.error));
    const unknown = batch.find((_grantee, index) => allowed.value[index] !== true);
    if (unknown !== undefined) {
      return err({
        code: "grantee_unknown",
        detail: "The grantee is not a user or team of the organisation.",
        source: { pointer: unknown.pointer },
      });
    }
  }
  return ok(undefined);
}
