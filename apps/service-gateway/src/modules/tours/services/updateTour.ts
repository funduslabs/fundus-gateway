import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { ITourRow } from "../interfaces/ITourRow.ts";
import { findTour } from "../repositories/findTour.ts";
import { lockTour } from "../repositories/lockTour.ts";
import { saveTour } from "../repositories/saveTour.ts";
import type { toursUpdateDocumentSchema } from "../schemas/toursUpdateDocumentSchema.ts";
import { assertNotErased } from "./assertNotErased.ts";
import { requireTourist } from "./requireTourist.ts";
import { tourEventsOf } from "./tourEventsOf.ts";
import { tourResourceOf } from "./tourResourceOf.ts";

/**
 * `updateTour`: stores where the caller stands in the guided tour, with
 * `If-Match`, so that two windows do not overwrite each other. The events
 * of `tourEventsOf` go out in the same transaction, in the name of the
 * gateway: they say how a tour went, never whose it was.
 *
 * @param context - The request, with the person who takes the tour.
 * @param input - The `If-Match` value and the parsed `tours` document.
 * @returns The `200` result with the `tours` resource, or the `403`, `412`, `422` or write error.
 */
export async function updateTour(
  context: IRequestContext,
  input: { readonly ifMatch: string; readonly document: z.output<typeof toursUpdateDocumentSchema> },
): Promise<IResult<IOperationResult, IRequestError>> {
  const person = await requireTourist(context);
  if (!person.isOk) return person;
  const { id, attributes } = input.document.data;
  const sameId = checkDocumentId({ documentId: id, resourceId: person.value });
  if (!sameId.isOk) return sameId;
  const written = await withTenantTransaction(context, async (transaction) => {
    const known = await assertNotErased(context, transaction, person.value);
    if (!known.isOk) return known;
    return writeTour(transaction, { userId: person.value, ifMatch: input.ifMatch, tour: attributes });
  });
  if (!written.isOk) return written;
  return ok(createResourceResult({ status: 200, resource: tourResourceOf(person.value, attributes) }));
}

/**
 * Stores the tour when `If-Match` matches, and emits what happened in it.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The person, the `If-Match` value and where they stand from now on.
 * @returns Ok once written, or the `412` or the error of an event.
 */
async function writeTour(
  transaction: ITenantTransaction,
  input: { readonly userId: string; readonly ifMatch: string; readonly tour: ITourRow },
): Promise<IResult<void, IRequestError>> {
  const { userId, ifMatch, tour } = input;
  await lockTour(transaction, userId);
  const current = await findTour(transaction, userId);
  const matches = checkIfMatch({ ifMatch, currentEtag: computeEtag(tourResourceOf(userId, current)) });
  if (!matches.isOk) return matches;
  await saveTour(transaction, userId, tour);
  for (const event of tourEventsOf(current, tour)) {
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      ...event,
      actor: GATEWAY_ACTOR,
    });
    if (!emitted.isOk) return emitted;
  }
  return ok(undefined);
}
