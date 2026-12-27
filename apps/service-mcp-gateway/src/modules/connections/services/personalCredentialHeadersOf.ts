import { ok } from "@fundusstack/platform-sdk/core";
import { withBackgroundTenantTransaction } from "../../../repositories/withBackgroundTenantTransaction.ts";
import type { IPersonalCredentialHeadersOf } from "../../../interfaces/IPersonalCredentialHeadersOf.ts";
import { personalCredentialOf } from "../../../services/personalCredentialOf.ts";

/**
 * The headers of a person's connection for a definition check of an
 * `oauth_per_person` server, in transactions of the server's
 * tenant; `undefined` while the person has no usable connection.
 *
 * @param context - The application context.
 * @param input - The tenant's and the person's IDs, the server with its URL and configuration time, and the signal.
 * @returns The credential headers, or undefined while the person has no usable connection.
 */
export const personalCredentialHeadersOf: IPersonalCredentialHeadersOf = async (context, input) => {
  const credential = await personalCredentialOf(context, {
    ...input,
    transact: (work) => withBackgroundTenantTransaction(context, { tenantId: input.tenantId, work }),
  });
  if (!credential.isOk) return credential;
  return ok("headers" in credential.value ? credential.value.headers : undefined);
};
