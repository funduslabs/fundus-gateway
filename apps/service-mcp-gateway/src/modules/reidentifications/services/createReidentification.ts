import { FundusError } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { reidentificationSubjectType } from "@fundusstack/pseudonymization";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { holdsAllTenantPermissions } from "../../../shared/access/holdsAllTenantPermissions.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { lockPseudonymMapping } from "../../../shared/pseudonyms/lockPseudonymMapping.ts";
import { openApproval } from "../../approvals/index.ts";
import { findCitedAuditRecords } from "../../audit/index.ts";
import { invalidCitation } from "../invalidCitation.ts";
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { personRequired } from "../personRequired.ts";
import { reidentificationApprovalPolicy } from "../reidentificationApprovalPolicy.ts";
import { REIDENTIFICATION_DECISION_DAYS } from "../reidentificationConstants.ts";
import { reidentificationOpen } from "../reidentificationOpen.ts";
import { insertReidentification } from "../repositories/insertReidentification.ts";
import type { reidentificationsCreateDocumentSchema } from "../schemas/reidentificationsCreateDocumentSchema.ts";
import { subjectErased } from "../subjectErased.ts";
import { isPerson } from "./canReidentify.ts";
import { emitReidentificationEvent } from "./emitReidentificationEvent.ts";
import { createUuidV7 } from "../../../shared/ids/createUuidV7.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/** Milliseconds a request waits for its decision. */
const DECISION_MS = REIDENTIFICATION_DECISION_DAYS * 24 * 3_600_000;

/**
 * Fails unless the caller may request a re-identification: a person
 * (`403` `person_required`) with `mcp-gateway.reidentify_audit` and
 * `mcp-gateway.read_audit` (`403` `permission_missing`). The route checks
 * it before `Idempotency-Key` too, so a replay never answers a caller who
 * lost the permissions.
 */
export async function requireReidentificationRequester(context: RequestContext): Promise<void> {
  // Until FUN-272: people-only permissions in the platform.
  if (!isPerson(context)) throw personRequired();
  if (
    !valueOf(await holdsAllTenantPermissions(context, [permissions.reidentifyAudit, permissions.readAudit]))
  ) {
    throw new FundusError(
      "permission_missing",
      `The permissions ${permissions.reidentifyAudit} and ${permissions.readAudit} are both needed.`,
      { status: 403 },
    );
  }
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
 */
export async function createReidentification(
  context: RequestContext,
  document: z.output<typeof reidentificationsCreateDocumentSchema>,
): Promise<OperationResult> {
  await requireReidentificationRequester(context);
  const { reason } = document.data.attributes;
  const auditRecordIds = document.data.relationships.auditRecords.data.map((record) => record.id);
  const requester = { type: "user", id: context.caller.principal.id } as const;
  const view = await withTenantTransactionThrowing(context, async (transaction) => {
    const records = await findCitedAuditRecords(transaction, auditRecordIds);
    if (records.length !== auditRecordIds.length) {
      throw new FundusError("not_found", "An audit record of the request does not exist.", { status: 404 });
    }
    if (records.some((record) => record.principalType !== "user")) {
      throw invalidCitation("Service accounts are not pseudonymised; their records name them already.");
    }
    const pseudonyms = new Set(records.map((record) => record.principal));
    const [pseudonym] = pseudonyms;
    if (pseudonym === undefined || pseudonyms.size > 1) {
      throw invalidCitation("The audit records must all name the same pseudonym.");
    }
    if (!(await lockPseudonymMapping(transaction, pseudonym))) throw subjectErased();
    const now = Date.now();
    const approval = await openApproval(transaction, {
      subjectType: reidentificationSubjectType,
      subjectId: pseudonym,
      requester,
      reason,
      policy: reidentificationApprovalPolicy,
      snapshot: { auditRecordIds },
      warnings: [],
      expiresAt: new Date(now + DECISION_MS),
    });
    if (approval.expiresAt === null) throw new Error("The approval was stored without its expiry.");
    const row = await insertReidentification(transaction, {
      id: createUuidV7(),
      approvalId: approval.id,
      pseudonym,
      auditRecordIds,
      requesterId: requester.id,
      createdAt: approval.createdAt,
      dueAt: approval.expiresAt,
    });
    await emitReidentificationEvent(transaction, { change: "requested", row, actor: requester });
    return { reidentification: row, approval, dueAt: approval.expiresAt };
  }).catch((error: unknown) => {
    throw isUniqueViolation(error, "approvals_request_open") ? reidentificationOpen() : error;
  });
  return createResourceResult({ status: 201, resource: reidentificationResourceOf(view) });
}
