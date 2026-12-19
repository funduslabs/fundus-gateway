import { recommendedPermissionsOf } from "../../../services/recommendedPermissionsOf.ts";
import type { ITemplateCatalog } from "../../../interfaces/ITemplateCatalog.ts";
import type { IRecommendedPermissionResource } from "../interfaces/IRecommendedPermissionResource.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";

/**
 * The recommended permissions of a server's template, resolved against its
 * stored tools by upstream name: the tools found, and the
 * names the server does not list. None for a server without a template or
 * whose template is no longer in the catalog. Each id is
 * `<serverId>.<recommendation>`.
 *
 * @param catalog - The loaded template catalog.
 * @param server - The server's row, with its template's ID.
 * @param tools - The server's stored tools.
 * @returns One `recommended-permissions` resource per recommendation of the template; empty without one.
 */
export function recommendationsOfServer(
  catalog: ITemplateCatalog,
  server: IServerRow,
  tools: readonly IToolRow[],
): IRecommendedPermissionResource[] {
  if (server.templateId === null) return [];
  const current = recommendedPermissionsOf(catalog, server.templateId);
  if (current === undefined) return [];
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return current.recommendations.map((recommendation) => {
    const found = recommendation.tools.flatMap((name) => {
      const tool = byName.get(name);
      return tool === undefined ? [] : [{ id: tool.id, name: tool.name, exposedName: tool.exposedName }];
    });
    return {
      type: "recommended-permissions",
      // Scoped to the server: the same recommendation of two servers resolves to different tools.
      id: `${server.id}.${recommendation.id}`,
      attributes: {
        recommendation: recommendation.id,
        templateId: server.templateId ?? "",
        templateVersion: current.version,
        audience: recommendation.audience,
        description: recommendation.description,
        tools: found,
        missingTools: recommendation.tools.filter((name) => !byName.has(name)),
      },
    };
  });
}
