import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { REIDENTIFICATION_SUBJECT_TYPE } from "@fundusstack/server-sdk/pseudonymization";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import type { IOpenReidentificationArgs } from "../interfaces/IOpenReidentificationArgs.ts";
import { lockPseudonymMapping } from "../../../repositories/lockPseudonymMapping.ts";
import { openApproval } from "../../../services/openApproval.ts";
import { findCitedAuditRecords } from "../../../repositories/findCitedAuditRecords.ts";
import { invalidCitation } from "../errors/invalidCitation.ts";
import { reidentificationResourceOf } from "./reidentificationResourceOf.ts";
import { reidentificationApprovalPolicy } from "../constants/reidentificationApprovalPolicy.ts";
import { REIDENTIFICATION_DECISION_DAYS } from "../constants/REIDENTIFICATION_DECISION_DAYS.ts";
import { reidentificationOpen } from "../errors/reidentificationOpen.ts";
import { insertReidentification } from "../repositories/insertReidentification.ts";
import type { reidentificationsCreateDocumentSchema } from "../schemas/reidentificationsCreateDocumentSchema.ts";
import { subjectErased } from "../errors/subjectErased.ts";
import { emitReidentificationEvent } from "./emitReidentificationEvent.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import { requireReidentificationRequester } from "./requireReidentificationRequester.ts";

/** Milliseconds a request waits for its decision. */
const DECISION_MS = REIDENTIFICATION_DECISION_DAYS * 24 * 3_600_000;

/**
 * The pseudonym the cited records name: `404` when a cited id is no record
 * of the tenant, `400` for records of a service account or of several principals.
 *
 * @param transaction - The tenant transaction to read in.
 * @param auditRecordIds - The cited audit records.
 * @returns The one pseudonym, or the `404` or `400`.
 */
async function citedPseudonymOf(
  transaction: ITenantTransaction,
  auditRecordIds: readonly string[],
): Promise<IResult<string, IRequestError>> {
  const records = await findCitedAuditRecords(transaction, auditRecordIds);
  if (records.length !== auditRecordIds.length) {
    return err({ code: "not_found", detail: "An audit record of the request does not exist." });
  }
  if (records.some((record) => record.principalType !== "user")) {
    return err(invalidCitation("Service accounts are not pseudonymised; their records name them already."));
  }
  const pseudonyms = new Set(records.map((record) => record.principal));
  const [pseudonym] = pseudonyms;
  if (pseudonym === undefined || pseudonyms.size > 1) {
    return err(invalidCitation("The audit records must all name the same pseudonym."));
  }
  return ok(pseudonym);
}

/**
 * Opens the approval request (four eyes, expiring after 7 days), stores the
 * re-identification and queues `mcp-gateway.reidentification.requested`.
 *
 * @param transaction - The tenant transaction, with the pseudonym's mapping row locked.
 * @param input - The requester, the pseudonym, the reason and the cited audit records.
 * @returns The new re-identification's view, or the error of a step.
 */
async function openReidentification(
  transaction: ITenantTransaction,
  input: IOpenReidentificationArgs,
): Promise<IResult<IReidentificationView, IRequestError>> {
  const { requester, pseudonym, auditRecordIds } = input;
  const opened = await openApproval(transaction, {
    subjectType: REIDENTIFICATION_SUBJECT_TYPE,
    subjectId: pseudonym,
    requester,
    reason: input.reason,
    policy: reidentificationApprovalPolicy,
    snapshot: { auditRecordIds },
    warnings: [],
    expiresAt: new Date(Date.now() + DECISION_MS),
  });
  if (!opened.isOk) return opened;
  const approval = opened.value;
  if (approval.expiresAt === null) {
    return err(requestErrorOf(new Error("The approval was stored without its expiry.")));
  }
  const rowWritten = await insertReidentification(transaction, {
    id: createUuidV7(),
    approvalId: approval.id,
    pseudonym,
    auditRecordIds,
    requesterId: requester.id,
    createdAt: approval.createdAt,
    dueAt: approval.expiresAt,
  });
  if (!rowWritten.isOk) return rowWritten;
  const row = rowWritten.value;
  const announced = await emitReidentificationEvent(transaction, {
    change: "requested",
    row,
    actor: requester,
  });
  if (!announced.isOk) return announced;
  return ok({ reidentification: row, approval, dueAt: approval.expiresAt });
}

/**
 * `createReidentification`: a person with
 * `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit` asks who is
 * behind the pseudonym of the audit records they cite, with a reason
 * (`403` for anyone else; the operation hides nothing). A cited id that is
 * no record of the tenant is `404`; records of a service account or of
 * several principals are `400`; a pseudonym whose person was deleted is
 * `409` `subject_erased`, one with an undecided request `409`
 * `reidentification_open`. In one transaction, with the pseudonym's
 * mapping row locked first: the approval request (four eyes,
 * expiring after 7 days), the re-identification and
 * `mcp-gateway.reidentification.requested`.
 *
 * @param context - The request's context.
 * @param document - The validated request document: the reason and the cited audit records.
 * @returns The `201` answer with the re-identification's resource, or the `400`, `403`, `404`, `409` or other error.
 */
export async function createReidentification(
  context: IRequestContext,
  document: z.output<typeof reidentificationsCreateDocumentSchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireReidentificationRequester(context);
  if (!permitted.isOk) return permitted;
  const { reason } = document.data.attributes;
  const auditRecordIds = document.data.relationships.auditRecords.data.map((record) => record.id);
  const requester = { type: "user", id: context.caller.principal.id } as const;
  const view = await withTenantTransaction(context, async (transaction) => {
    const pseudonym = await citedPseudonymOf(transaction, auditRecordIds);
    if (!pseudonym.isOk) return pseudonym;
    if (!(await lockPseudonymMapping(transaction, pseudonym.value))) return err(subjectErased());
    return openReidentification(transaction, {
      requester,
      pseudonym: pseudonym.value,
      reason,
      auditRecordIds,
    });
  });
  if (!view.isOk) {
    return isUniqueViolation(view.error.cause, "approvals_request_open") ? err(reidentificationOpen()) : view;
  }
  return ok(createResourceResult({ status: 201, resource: reidentificationResourceOf(view.value) }));
}
