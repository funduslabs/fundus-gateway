import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { findSettings } from "../repositories/findSettings.ts";
import { requireSettingsReader } from "./requireSettingsReader.ts";
import { serverApproversOf } from "./serverApproversOf.ts";
import { settingsResourceOf } from "./settingsResourceOf.ts";

/**
 * `getSettings`: the gateway settings of the caller's tenant with their
 * strong `ETag`, and in `meta` whether at most one person may approve
 * servers, whose own servers would wait for good while a second person is
 * asked for.
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @returns The `200` result with the `settings` resource, or the `403`, `404` without a gateway, or read error.
 */
export async function getSettings(
  context: IRequestContext,
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await requireSettingsReader(context);
  if (!readable.isOk) return readable;
  const found = await withTenantTransaction(context, async (transaction) => {
    const settings = await findSettings(transaction);
    return settings === undefined ? err(notFoundError("The gateway")) : ok(settings);
  });
  if (!found.isOk) return found;
  return ok(
    createResourceResult({
      status: 200,
      resource: settingsResourceOf(context.caller.tenantId, found.value),
      meta: { serverApprovers: await serverApproversOf(context) },
    }),
  );
}
