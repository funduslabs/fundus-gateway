import { err, type IErrorCode, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "../../../constants/OBJECT_PERMISSIONS.ts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IGrantee } from "../interfaces/IGrantee.ts";
import type { IGrantTools } from "../interfaces/IGrantTools.ts";
import type { IAcceptedRecommendation } from "../interfaces/IAcceptedRecommendation.ts";
import { toolGrantsOf } from "./toolGrantsOf.ts";
import type { IRecommendedPermissionResource } from "../interfaces/IRecommendedPermissionResource.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import type { recommendedPermissionApplicationsDocumentSchema } from "../schemas/recommendedPermissionApplicationsDocumentSchema.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { assertGranteesInTenant } from "./assertGranteesInTenant.ts";
import { recommendationsEtagOf } from "./recommendationsEtagOf.ts";
import { recommendationsOfServer } from "./recommendationsOfServer.ts";

/** A `409` whose code says why the server has nothing to apply. */
function conflict(
  code: Extract<IErrorCode, "server_tools_not_discovered" | "server_without_template">,
  detail: string,
): IRequestError {
  return { code, detail };
}

/**
 * `applyRecommendedPermissions`: grants the recommendations of the
 * server's template the administrator accepts, each to the users and teams
 * chosen for it, as one confirmed action. `If-Match` must be
 * the exact `ETag` of `listRecommendedPermissions` (`*` is refused), so a
 * changed server, catalog or tool list is a `412`. Every grantee must be a
 * user or team of the tenant (`422` `grantee_unknown`), checked before
 * anything is written; at most 500 grants, one atomic write.
 * Needs `gateway/server#manage` (`404` otherwise). A server without a
 * template (or whose template is no longer shipped) is `409`
 * `server_without_template`, one whose tools are not discovered yet `409`
 * `server_tools_not_discovered`; an unknown recommendation is `400`. In one
 * tenant transaction each tool of each accepted recommendation is granted
 * to each chosen grantee with `grantTools` of the module `permissions`, which
 * stores them as grants; tools the server does
 * not list are left out. Nothing is usable before approval, since
 * `tool#call` needs the tool to be available. Answers the server the
 * command addressed, with its `ETag` (§ 8.10 (2)).
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID, the `If-Match` value, the parsed document and the `grantTools` of `permissions`.
 * @returns The `200` result with the server's resource, or the `400`, `404`, `409`, `412`, `422` or write error.
 */
export async function applyRecommendedPermissions(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof recommendedPermissionApplicationsDocumentSchema>;
    readonly grantTools: IGrantTools;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { serverId } = input;
  const permitted = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFoundError("The server"));
  const { grants } = input.document.data.attributes;
  const known = await assertGranteesInTenant(context, granteesOf(grants));
  if (!known.isOk) return known;
  const applied = await withTenantTransaction(context, async (transaction) => {
    const resolved = await recommendationsToApply(transaction, context, input);
    if (!resolved.isOk) return resolved;
    const { server, recommendations } = resolved.value;
    const toolGrants = toolGrantsOf(recommendations, grants);
    if (!toolGrants.isOk) return toolGrants;
    const { principal } = context.caller;
    const ids = await input.grantTools(transaction, {
      serverId,
      actor: { type: principal.type, id: principal.id },
      grants: toolGrants.value,
    });
    if (!ids.isOk) return ids;
    return ok({ server, messageIds: ids.value });
  });
  if (!applied.isOk) return applied;
  const { server, messageIds } = applied.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverResourceOf(server) }));
}

/**
 * Every grantee the document names, once, with the pointer of its first mention.
 *
 * @param grants - The accepted recommendations of the document with their grantees.
 * @returns The grantees in the order of the document.
 */
function granteesOf(
  grants: readonly IAcceptedRecommendation[],
): readonly { readonly grantee: IGrantee; readonly pointer: string }[] {
  const grantees = new Map<string, { readonly grantee: IGrantee; readonly pointer: string }>();
  const mentions = grants.flatMap((accepted, index) =>
    accepted.grantees.map((grantee, position) => ({
      grantee,
      pointer: `/data/attributes/grants/${index}/grantees/${position}/id`,
    })),
  );
  for (const mention of mentions) {
    const key = `${mention.grantee.type}:${mention.grantee.id}`;
    if (!grantees.has(key)) grantees.set(key, mention);
  }
  return [...grantees.values()];
}

/**
 * The locked server and the recommendations of its template, while `If-Match` is their `ETag`.
 *
 * @param transaction - The tenant transaction to read in.
 * @param context - The request, with the loaded template catalog.
 * @param input - The server's ID and the `If-Match` value.
 * @returns The server and its recommendations, or the `404`, `409` or `412` error.
 */
async function recommendationsToApply(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: { readonly serverId: string; readonly ifMatch: string },
): Promise<
  IResult<
    { readonly server: IServerRow; readonly recommendations: readonly IRecommendedPermissionResource[] },
    IRequestError
  >
> {
  const { serverId } = input;
  const server = await findServer(transaction, { serverId, shouldLock: true });
  if (server === undefined) return err(notFoundError("The server"));
  if (server.status === "discovery_pending") {
    return err(
      conflict(
        "server_tools_not_discovered",
        "The server's tools are not discovered yet; apply the recommended permissions once they are.",
      ),
    );
  }
  const recommendations = recommendationsOfServer(
    context.templates,
    server,
    await findServerTools(transaction, serverId),
  );
  if (recommendations.length === 0) {
    return err(
      conflict("server_without_template", "The server has no template with recommended permissions."),
    );
  }
  if (input.ifMatch !== recommendationsEtagOf(server, recommendations)) {
    return err({
      code: "precondition_failed",
      detail: "The recommended permissions changed; read them again and confirm the current ones.",
    });
  }
  return ok({ server, recommendations });
}
