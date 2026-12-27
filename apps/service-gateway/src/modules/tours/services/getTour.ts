import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { findTour } from "../repositories/findTour.ts";
import { requireTourist } from "./requireTourist.ts";
import { tourResourceOf } from "./tourResourceOf.ts";

/**
 * `getTour`: how far the caller got in the guided tour, with its strong
 * `ETag`; `not_started` for whoever never took it. Nobody can read it of
 * someone else.
 *
 * @param context - The request, with the person who asks.
 * @returns The `200` result with the `tours` resource, or the `403` or read error.
 */
export async function getTour(context: IRequestContext): Promise<IResult<IOperationResult, IRequestError>> {
  const person = await requireTourist(context);
  if (!person.isOk) return person;
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(await findTour(transaction, person.value)),
  );
  if (!found.isOk) return found;
  return ok(createResourceResult({ status: 200, resource: tourResourceOf(person.value, found.value) }));
}
