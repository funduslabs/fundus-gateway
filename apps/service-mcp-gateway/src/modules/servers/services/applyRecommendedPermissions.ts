import { FundusError, type IErrorCode } from "@fundusstack/core";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult, toHttpError } from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { Grantee } from "../interfaces/Grantee.ts";
import type { GrantTools } from "../interfaces/GrantTools.ts";
import type { ToolGrant } from "../interfaces/ToolGrant.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import type { recommendedPermissionApplicationsDocumentSchema } from "../schemas/recommendedPermissionApplicationsDocumentSchema.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { assertGranteesInTenant } from "./assertGranteesInTenant.ts";
import { recommendationsEtagOf } from "./recommendationsEtagOf.ts";
import { recommendationsOfServer } from "./recommendationsOfServer.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/** The most grants one application writes: one atomic relationship write of the outbox. */
const MAX_GRANTS = 500;

/** The `400` of a member of the document that does not fit the server, at the member it names. */
function invalid(path: readonly (string | number)[], message: string): Error {
  return toHttpError({
    code: "invalid_request",
    detail: "The request does not match the API document.",
    errors: [{ detail: message, source: { pointer: path.map((key) => `/${key}`).join("") } }],
  });
}

/** A `409` whose code says why the server has nothing to apply. */
function conflict(code: IErrorCode, detail: string): FundusError {
  return new FundusError(code, detail, { status: 409 });
}

/**
 * `applyRecommendedPermissions`: grants the recommendations of the
 * server's template the administrator accepts, each to the users and teams
 * chosen for it, as one confirmed action. `If-Match` must be
 * the exact `ETag` of `listRecommendedPermissions` (`*` is refused), so a
 * changed server, catalog or tool list is a `412`. Every grantee must be a
 * user or team of the tenant (`422` `grantee_unknown`), checked before
 * anything is written; at most 500 grants, one atomic write.
 * Needs `mcp_gateway/server#manage` (`404` otherwise). A server without a
 * template (or whose template is no longer shipped) is `409`
 * `server_without_template`, one whose tools are not discovered yet `409`
 * `server_tools_not_discovered`; an unknown recommendation is `400`. In one
 * tenant transaction each tool of each accepted recommendation is granted
 * to each chosen grantee with `grantTools` of the module `permissions`, which
 * stores them as grants; tools the server does
 * not list are left out. Nothing is usable before approval, since
 * `tool#call` needs the tool to be available. Answers the server the
 * command addressed, with its `ETag` (§ 8.10 (2)).
 */
export async function applyRecommendedPermissions(
  context: RequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof recommendedPermissionApplicationsDocumentSchema>;
    readonly grantTools: GrantTools;
  },
): Promise<OperationResult> {
  const { serverId } = input;
  if (!valueOf(await holdsObjectPermission(context, objectPermissions.serverManage, serverId))) {
    throw fundusErrorOf(notFoundError("The server"));
  }
  const grantees = new Map<string, { readonly grantee: Grantee; readonly pointer: string }>();
  for (const [index, accepted] of input.document.data.attributes.grants.entries()) {
    for (const [position, grantee] of accepted.grantees.entries()) {
      const key = `${grantee.type}:${grantee.id}`;
      if (!grantees.has(key)) {
        grantees.set(key, { grantee, pointer: `/data/attributes/grants/${index}/grantees/${position}/id` });
      }
    }
  }
  await assertGranteesInTenant(context, [...grantees.values()]);
  const { caller } = context;
  const applied = await withTenantTransactionThrowing(context, async (transaction) => {
    const server = await findServer(transaction, { serverId, lock: true });
    if (server === undefined) return undefined;
    if (server.status === "discovery_pending") {
      throw conflict(
        "server_tools_not_discovered",
        "The server's tools are not discovered yet; apply the recommended permissions once they are.",
      );
    }
    const recommendations = recommendationsOfServer(
      context.templates,
      server,
      await findServerTools(transaction, serverId),
    );
    if (recommendations.length === 0) {
      throw conflict("server_without_template", "The server has no template with recommended permissions.");
    }
    if (input.ifMatch !== recommendationsEtagOf(server, recommendations)) {
      throw new FundusError(
        "precondition_failed",
        "The recommended permissions changed; read them again and confirm the current ones.",
        { status: 412 },
      );
    }
    const byId = new Map(
      recommendations.map((recommendation) => [recommendation.attributes.recommendation, recommendation]),
    );
    const grants = new Map<string, ToolGrant>();
    for (const [index, accepted] of input.document.data.attributes.grants.entries()) {
      const recommendation = byId.get(accepted.recommendation);
      if (recommendation === undefined) {
        throw invalid(
          ["data", "attributes", "grants", index, "recommendation"],
          "Must be a recommended permission of the server's template.",
        );
      }
      for (const tool of recommendation.attributes.tools) {
        for (const subject of accepted.grantees) {
          const key = `${tool.id} ${subject.type}:${subject.id}:${subject.type === "team" && subject.includeSubteams}`;
          grants.set(key, { toolId: tool.id, subject });
        }
      }
    }
    if (grants.size > MAX_GRANTS) {
      throw invalid(
        ["data", "attributes", "grants"],
        `Would grant more than ${MAX_GRANTS} permissions at once.`,
      );
    }
    const ids = await input.grantTools(transaction, {
      serverId,
      actor: { type: caller.principal.type, id: caller.principal.id },
      grants: [...grants.values()],
    });
    return { server, messageIds: ids };
  });
  if (applied === undefined) throw fundusErrorOf(notFoundError("The server"));
  await applyRelationships(context, applied.messageIds);
  return createResourceResult({ status: 200, resource: serverResourceOf(applied.server) });
}
