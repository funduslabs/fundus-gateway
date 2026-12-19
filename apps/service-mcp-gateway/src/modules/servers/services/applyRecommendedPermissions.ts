import { err, type IErrorCode, type IResult, ok } from "@fundusstack/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IGrantee } from "../interfaces/IGrantee.ts";
import type { IGrantTools } from "../interfaces/IGrantTools.ts";
import type { IToolGrant } from "../interfaces/IToolGrant.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import type { recommendedPermissionApplicationsDocumentSchema } from "../schemas/recommendedPermissionApplicationsDocumentSchema.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { assertGranteesInTenant } from "./assertGranteesInTenant.ts";
import { recommendationsEtagOf } from "./recommendationsEtagOf.ts";
import { recommendationsOfServer } from "./recommendationsOfServer.ts";

/** The most grants one application writes: one atomic relationship write of the outbox. */
const MAX_GRANTS = 500;

/** The `400` of a member of the document that does not fit the server, at the member it names. */
function invalid(path: readonly (string | number)[], message: string): RequestError {
  return {
    code: "invalid_request",
    detail: "The request does not match the API document.",
    errors: [{ detail: message, source: { pointer: path.map((key) => `/${key}`).join("") } }],
  };
}

/** A `409` whose code says why the server has nothing to apply. */
function conflict(
  code: Extract<IErrorCode, "server_tools_not_discovered" | "server_without_template">,
  detail: string,
): RequestError {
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
): Promise<IResult<OperationResult, RequestError>> {
  const { serverId } = input;
  const permitted = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFoundError("The server"));
  const grantees = new Map<string, { readonly grantee: IGrantee; readonly pointer: string }>();
  for (const [index, accepted] of input.document.data.attributes.grants.entries()) {
    for (const [position, grantee] of accepted.grantees.entries()) {
      const key = `${grantee.type}:${grantee.id}`;
      if (!grantees.has(key)) {
        grantees.set(key, { grantee, pointer: `/data/attributes/grants/${index}/grantees/${position}/id` });
      }
    }
  }
  const known = await assertGranteesInTenant(context, [...grantees.values()]);
  if (!known.isOk) return known;
  const { caller } = context;
  const applied = await withTenantTransaction(context, async (transaction) => {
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
    const byId = new Map(
      recommendations.map((recommendation) => [recommendation.attributes.recommendation, recommendation]),
    );
    const grants = new Map<string, IToolGrant>();
    for (const [index, accepted] of input.document.data.attributes.grants.entries()) {
      const recommendation = byId.get(accepted.recommendation);
      if (recommendation === undefined) {
        return err(
          invalid(
            ["data", "attributes", "grants", index, "recommendation"],
            "Must be a recommended permission of the server's template.",
          ),
        );
      }
      for (const tool of recommendation.attributes.tools) {
        for (const subject of accepted.grantees) {
          const key = `${tool.id} ${subject.type}:${subject.id}:${subject.type === "team" && subject.shouldIncludeSubteams}`;
          grants.set(key, { toolId: tool.id, subject });
        }
      }
    }
    if (grants.size > MAX_GRANTS) {
      return err(
        invalid(["data", "attributes", "grants"], `Would grant more than ${MAX_GRANTS} permissions at once.`),
      );
    }
    const ids = await input.grantTools(transaction, {
      serverId,
      actor: { type: caller.principal.type, id: caller.principal.id },
      grants: [...grants.values()],
    });
    if (!ids.isOk) return ids;
    return ok({ server, messageIds: ids.value });
  });
  if (!applied.isOk) return applied;
  const { server, messageIds } = applied.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverResourceOf(server) }));
}
