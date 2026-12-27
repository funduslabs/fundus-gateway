import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { ICallerPrincipal } from "../../../interfaces/ICallerPrincipal.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { ISettings } from "../interfaces/ISettings.ts";
import { findSettings } from "../repositories/findSettings.ts";
import { insertSettingChange } from "../repositories/insertSettingChange.ts";
import { updateSettingsRow } from "../repositories/updateSettingsRow.ts";
import type { settingsUpdateDocumentSchema } from "../schemas/settingsUpdateDocumentSchema.ts";
import { settingsResourceOf } from "./settingsResourceOf.ts";

/**
 * `updateSettings`: changes the gateway settings of the caller's tenant
 * with `If-Match`. Needs `mcp-gateway.manage_settings` (`403`), which no
 * other permission of the gateway includes, `mcp-gateway.approve_servers`
 * least of all. The change, its record (`listSettingChanges`) and
 * `mcp-gateway.settings.changed`, both with who, when, the old and the new
 * value, are written in one transaction; nothing when nothing changed.
 * Approval requests that are open keep the policy they were opened with.
 *
 * @param context - The request, with the caller whose permission is checked.
 * @param input - The `If-Match` value and the parsed `settings` document.
 * @returns The `200` result with the `settings` resource, or the `403`, `404`, `412`, `422` or write error.
 */
export async function updateSettings(
  context: IRequestContext,
  input: {
    readonly ifMatch: string;
    readonly document: z.output<typeof settingsUpdateDocumentSchema>;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.manageSettings);
  if (!permitted.isOk) return permitted;
  const { tenantId, principal } = context.caller;
  const { id, attributes } = input.document.data;
  const sameId = checkDocumentId({ documentId: id, resourceId: tenantId });
  if (!sameId.isOk) return sameId;
  const written = await withTenantTransaction(context, (transaction) =>
    writeSettings(transaction, {
      ifMatch: input.ifMatch,
      isSecondApproverRequired: attributes.isSecondApproverRequired,
      actor: { type: principal.type, id: principal.id },
    }),
  );
  if (!written.isOk) return written;
  return ok(createResourceResult({ status: 200, resource: settingsResourceOf(tenantId, written.value) }));
}

/**
 * Writes the changed setting to the locked row when `If-Match` matches, records the change and emits it.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The `If-Match` value, the new value (undefined keeps it) and who changes it.
 * @returns The settings from now on, or the `404`, `412` or write error.
 */
async function writeSettings(
  transaction: ITenantTransaction,
  input: {
    readonly ifMatch: string;
    readonly isSecondApproverRequired: boolean | undefined;
    readonly actor: ICallerPrincipal;
  },
): Promise<IResult<ISettings, IRequestError>> {
  const current = await findSettings(transaction, { shouldLock: true });
  if (current === undefined) return err(notFoundError("The gateway"));
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(settingsResourceOf(transaction.tenantId, current)),
  });
  if (!matches.isOk) return matches;
  const from = current.isSecondApproverRequired;
  const to = input.isSecondApproverRequired ?? from;
  if (from === to) return ok(current);
  const updated = await updateSettingsRow(transaction, { isSecondApproverRequired: to });
  if (!updated.isOk) return updated;
  await insertSettingChange(transaction, {
    setting: "isSecondApproverRequired",
    previousValue: from,
    newValue: to,
    changedBy: input.actor,
  });
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: "mcp-gateway.settings.changed",
    actor: input.actor,
    data: { changes: { isSecondApproverRequired: { from, to } } },
  });
  return emitted.isOk ? updated : emitted;
}
