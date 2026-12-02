import { FundusError } from "@funduslabs/core";
import { objectPermissions } from "@funduslabs/mcp-gateway-contracts";
import { createValidationError, type OperationResult } from "@funduslabs/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import type { Grantee } from "../interfaces/Grantee.ts";
import type { ToolGrant } from "../interfaces/ToolGrant.ts";
import { findServer } from "../repositories/findServer.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import type { recommendedPermissionApplicationsDocumentSchema } from "../schemas/recommendedPermissionApplicationsDocumentSchema.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { assertGranteesInTenant } from "./assertGranteesInTenant.ts";
import { grantToolPermissions } from "./grantToolPermissions.ts";
import { recommendationsEtagOf } from "./recommendationsEtagOf.ts";
import { recommendationsOfServer } from "./recommendationsOfServer.ts";

/** The most grants one application writes: one atomic relationship write of the outbox. */
const MAX_GRANTS = 500;

/** A `409` whose code says why the server has nothing to apply. */
function conflict(code: string, detail: string): FundusError {
  return new FundusError(code, detail, { status: 409 });
}

/**
 * `applyRecommendedPermissions`: grants the recommendations of the
 * server's template the administrator accepts, each to the users and teams
 * chosen for it, as one confirmed action (ADR 0010 §7). `If-Match` must be
 * the exact `ETag` of `listRecommendedPermissions` (`*` is refused), so a
 * changed server, catalog or tool list is a `412`. Every grantee must be a
 * user or team of the tenant (`422` `grantee_unknown`), checked before
 * anything is written; at most 500 grants, one atomic write.
 * Needs `mcp_gateway/server#manage` (`404` otherwise). A server without a
 * template (or whose template is no longer shipped) is `409`
 * `server_without_template`, one whose tools are not discovered yet `409`
 * `server_tools_not_discovered`; an unknown recommendation is `400`. In one
 * tenant transaction each tool of each accepted recommendation is granted
 * to each chosen grantee (`grantToolPermissions`); tools the server does
 * not list are left out. Nothing is usable before approval, since
 * `tool#call` needs the tool to be available.
 */
export async function applyRecommendedPermissions(
  context: RequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof recommendedPermissionApplicationsDocumentSchema>;
  },
): Promise<OperationResult> {
  const { serverId } = input;
  if (!(await holdsObjectPermission(context, objectPermissions.serverManage, serverId))) {
    throw notFoundError("The server");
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
  const messageIds = await withTenantTransaction(context, async (transaction) => {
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
        throw createValidationError({
          location: "body",
          issues: [
            {
              message: "Must be a recommended permission of the server's template.",
              path: ["data", "attributes", "grants", index, "recommendation"],
            },
          ],
        });
      }
      for (const tool of recommendation.attributes.tools) {
        for (const subject of accepted.grantees) {
          const key = `${tool.id} ${subject.type}:${subject.id}:${subject.type === "team" && subject.includeSubteams}`;
          grants.set(key, { toolId: tool.id, subject });
        }
      }
    }
    if (grants.size > MAX_GRANTS) {
      throw createValidationError({
        location: "body",
        issues: [
          {
            message: `Would grant more than ${MAX_GRANTS} permissions at once.`,
            path: ["data", "attributes", "grants"],
          },
        ],
      });
    }
    return grantToolPermissions(outboxTransactionOf(transaction), {
      tenantId: caller.tenantId,
      serverId,
      actor: { type: caller.principal.type, id: caller.principal.id },
      grants: [...grants.values()],
    });
  });
  if (messageIds === undefined) throw notFoundError("The server");
  await applyRelationships(context, messageIds);
  return { status: 204 };
}
