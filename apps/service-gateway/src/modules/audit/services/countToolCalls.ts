import { createHash } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IOperationResult, IRequestError } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { OBJECT_PERMISSIONS } from "../../../constants/OBJECT_PERMISSIONS.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { findToolCallTotals } from "../repositories/findToolCallTotals.ts";
import type { toolCallTotalsCreateDocumentSchema } from "../schemas/toolCallTotalsCreateDocumentSchema.ts";
import { countableDaysOf } from "./countableDaysOf.ts";
import { findPseudonyms } from "./findPseudonyms.ts";
import { storeToolCallTotals } from "./storeToolCallTotals.ts";
import { toolCallTotalsDocumentOf } from "./toolCallTotalsDocumentOf.ts";

/** Whether the caller is a service that may count at this gateway: `404` for any but its tenant's, `403` without the permission. */
async function assertServiceMayCount(
  context: IRequestContext,
  gatewayId: string,
): Promise<IResult<true, IRequestError>> {
  // A service may hold the permission at the gateways of several tenants, but its token is for one: every
  // other gateway is answered like one that does not exist, before anything is checked or read.
  if (gatewayId !== context.caller.tenantId) return err(notFoundError("The gateway"));
  const { gatewayCountToolCalls } = OBJECT_PERMISSIONS;
  const permitted = await holdsObjectPermission(context, gatewayCountToolCalls, gatewayId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) {
    return err({
      code: "permission_missing",
      detail: `The permission ${gatewayCountToolCalls} is missing.`,
    });
  }
  return ok(true);
}

/** The digest that recognises a repeated request without keeping the user ids. */
function peopleDigestOf(parts: readonly string[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

/**
 * `countToolCalls`: how many tool calls the named users made on a
 * finished day (UTC), by result. Only a service of the installation that
 * the tenant has enabled may ask (`gateway/gateway#count_tool_calls`, `403`
 * otherwise). The totals are withheld (`null`) when fewer than five of the
 * users made calls or almost all calls are of one. A day is counted once:
 * the same users get the same answer again, and any others get no totals,
 * so that two lists that differ by one person tell nothing about them. The
 * answer never says how many people were counted or why there are no totals.
 *
 * @param context - The request, with the caller whose permission is checked.
 * @param input - The gateway of the path, and the request document with the day and the users to count.
 * @returns The `201` with the `tool-call-totals` document, or the `400`, `403`, `404` or other error.
 */
export async function countToolCalls(
  context: IRequestContext,
  input: {
    readonly gatewayId: string;
    readonly document: z.output<typeof toolCallTotalsCreateDocumentSchema>;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await assertServiceMayCount(context, input.gatewayId);
  if (!permitted.isOk) return permitted;
  const { date: day } = input.document.data.attributes;
  const { oldest, newest } = countableDaysOf(new Date());
  if (day < oldest || day > newest) {
    return err({
      code: "invalid_request",
      detail: `The date must be a finished day (UTC) from ${oldest} to ${newest}.`,
      source: { pointer: "/data/attributes/date" },
    });
  }
  const userIds = [...new Set(input.document.data.attributes.userIds)].toSorted();
  const peopleDigest = peopleDigestOf([context.caller.tenantId, day, ...userIds]);
  const known = await withTenantTransaction(context, async (transaction) =>
    ok(await findToolCallTotals(transaction, day)),
  );
  if (!known.isOk) return known;
  if (known.value !== undefined) {
    return ok({ status: 201, document: toolCallTotalsDocumentOf(known.value, peopleDigest) });
  }
  const pseudonyms = await findPseudonyms(context, userIds);
  if (!pseudonyms.isOk) return pseudonyms;
  const stored = await storeToolCallTotals(
    context,
    { day, oldestDay: oldest, peopleDigest },
    pseudonyms.value,
  );
  if (!stored.isOk) return stored;
  return ok({ status: 201, document: toolCallTotalsDocumentOf(stored.value, peopleDigest) });
}
