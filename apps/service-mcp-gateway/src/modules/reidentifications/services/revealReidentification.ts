import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { reidentificationResourceOf } from "./reidentificationResourceOf.ts";
import { reidentificationRestored } from "../errors/reidentificationRestored.ts";
import { subjectErased } from "../errors/subjectErased.ts";
import { requireReidentificationAccess } from "./requireReidentificationAccess.ts";
import { displayNameOf } from "./displayNameOf.ts";
import { revealIdentity } from "./revealIdentity.ts";

/**
 * `revealReidentification`: the requester of an
 * approved re-identification sees, once and within the reveal window, the
 * user id behind the pseudonym, the display name the platform shows them,
 * and the client of each cited record: its label and the id and name behind it. In one transaction:
 * `@fundusstack/server-sdk/pseudonymization` resolves the pseudonym under its subject
 * lock and fences the approval against a second use, the
 * re-identification becomes `revealed` only if it is still `approved`, and
 * `mcp-gateway.pseudonym.reidentified` (the approval id only) is queued.
 * The identity is answered after the commit, never cached, and stored,
 * logged or sent nowhere else. Requester, state, deadline and permissions
 * are checked again once the subject lock is held. Before the request is
 * looked up, anyone without both permissions (only people hold
 * `reidentify_audit`) is refused with `403` `permission_missing`; a request
 * that is missing or of another tenant is `404`, anyone but the requester
 * gets `403` `not_requester`;
 * a deleted person closes the request as `subject_erased` (`409`), one
 * requested before a database restore as `restored` (`409`
 * `reidentification_restored`).
 *
 * @param context - The request's context.
 * @param reidentificationId - The ID of the re-identification to reveal.
 * @returns The `200` answer, not to be cached, with the identity in `meta`, or the `403`, `404`, `409` or other error.
 */
export async function revealReidentification(
  context: IRequestContext,
  reidentificationId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireReidentificationAccess(context);
  if (!permitted.isOk) return permitted;
  const revealed = await withTenantTransaction(context, (transaction) =>
    revealIdentity(context, transaction, reidentificationId),
  );
  if (!revealed.isOk) return revealed;
  if (revealed.value === "erased") return err(subjectErased());
  if (revealed.value === "restored") return err(reidentificationRestored());
  const { view, userId, clients } = revealed.value;
  const displayName = await displayNameOf(context, userId);
  return ok({
    ...createResourceResult({
      status: 200,
      resource: reidentificationResourceOf(view),
      meta: { identity: { userId, displayName, clients } },
    }),
    headers: { "Cache-Control": "no-store" },
  });
}
