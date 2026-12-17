import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { withBackgroundTenantTransactionThrowing } from "../../../shared/database/withBackgroundTenantTransactionThrowing.ts";
import type { PersonalCredentialHeadersOf } from "../../servers/index.ts";
import { personalCredentialOf } from "./personalCredentialOf.ts";

/**
 * The headers of a person's connection for a definition check of an
 * `oauth_per_person` server, in transactions of the server's
 * tenant; `undefined` while the person has no usable connection.
 */
export const personalCredentialHeadersOf: PersonalCredentialHeadersOf = async (context, input) => {
  const credential = await personalCredentialOf(context, {
    ...input,
    transact: <TResult>(work: (transaction: TenantTransaction) => Promise<TResult>) =>
      withBackgroundTenantTransactionThrowing(context, { tenantId: input.tenantId, work }),
  });
  return "headers" in credential ? credential.headers : undefined;
};
