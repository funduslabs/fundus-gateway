import { withBackgroundTenantTransaction } from "../../../shared/database/withBackgroundTenantTransaction.ts";
import { rethrownValueOf } from "../../../shared/results/rethrownValueOf.ts";
import type { PersonalCredentialHeadersOf } from "../../servers/index.ts";
import { personalCredentialOf } from "./personalCredentialOf.ts";

/**
 * The headers of a person's connection for a definition check of an
 * `oauth_per_person` server, in transactions of the server's
 * tenant; `undefined` while the person has no usable connection. The
 * definition checker takes a function that rejects on failure.
 */
export const personalCredentialHeadersOf: PersonalCredentialHeadersOf = async (context, input) => {
  const credential = rethrownValueOf(
    await personalCredentialOf(context, {
      ...input,
      transact: (work) => withBackgroundTenantTransaction(context, { tenantId: input.tenantId, work }),
    }),
  );
  return "headers" in credential ? credential.headers : undefined;
};
