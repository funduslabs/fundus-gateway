import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IBackgroundTenantTransactionArgs } from "../interfaces/IBackgroundTenantTransactionArgs.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs the handling of a platform event in a transaction of the
 * event's tenant, like `withTenantTransaction`. The tenant comes from an
 * event whose Standard Webhooks signature was verified, never from an
 * unverified request. Like a
 * request it is refused while the tenant's data is being purged (`503`, so
 * the platform delivers it again later), except the purge's own (`isPurge`).
 *
 * @param context - The database context whose pool runs the transaction.
 * @param input - The event's tenant ID, the work and whether the event is the tenant purge.
 * @returns The work's result, or the error of the work, of the transaction or of a refusal.
 */
export function withPlatformEventTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  input: IBackgroundTenantTransactionArgs<TValue, TError> & { readonly isPurge?: boolean },
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTenantTransaction(context, { ...input, shouldRefusePurging: input.isPurge !== true });
}
