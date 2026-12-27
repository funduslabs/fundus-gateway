import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IAcceptedRecommendation } from "../interfaces/IAcceptedRecommendation.ts";
import type { IGrantee } from "../interfaces/IGrantee.ts";
import type { IRecommendedPermissionResource } from "../interfaces/IRecommendedPermissionResource.ts";
import type { IToolGrant } from "../interfaces/IToolGrant.ts";

/** The most grants one application writes: one atomic relationship write of the outbox. */
const MAX_GRANTS = 500;

/**
 * The grants of every tool of each accepted recommendation to each of its grantees, each once.
 *
 * @param recommendations - The recommendations of the server's template.
 * @param grants - The accepted recommendations of the document with their grantees.
 * @returns The tool grants, or the `400` of an unknown recommendation or of more than 500 grants.
 */
export function toolGrantsOf(
  recommendations: readonly IRecommendedPermissionResource[],
  grants: readonly IAcceptedRecommendation[],
): IResult<readonly IToolGrant[], IRequestError> {
  const byId = new Map(
    recommendations.map((recommendation) => [recommendation.attributes.recommendation, recommendation]),
  );
  const toolGrants = new Map<string, IToolGrant>();
  for (const [index, accepted] of grants.entries()) {
    const recommendation = byId.get(accepted.recommendation);
    if (recommendation === undefined) {
      return err(
        invalid(
          ["data", "attributes", "grants", index, "recommendation"],
          "Must be a recommended permission of the server's template.",
        ),
      );
    }
    for (const [key, grant] of grantsOfTools(recommendation, accepted.grantees)) toolGrants.set(key, grant);
  }
  if (toolGrants.size > MAX_GRANTS) {
    return err(
      invalid(["data", "attributes", "grants"], `Would grant more than ${MAX_GRANTS} permissions at once.`),
    );
  }
  return ok([...toolGrants.values()]);
}

/**
 * The grants of a recommendation's tools to its grantees, by a key that tells equal grants.
 *
 * @param recommendation - The recommendation with its tools.
 * @param grantees - The grantees chosen for it.
 * @returns The grants with their keys, tool by tool.
 */
function grantsOfTools(
  recommendation: IRecommendedPermissionResource,
  grantees: readonly IGrantee[],
): readonly (readonly [string, IToolGrant])[] {
  return recommendation.attributes.tools.flatMap((tool) =>
    grantees.map((subject): readonly [string, IToolGrant] => {
      const key = `${tool.id} ${subject.type}:${subject.id}:${subject.type === "team" && subject.shouldIncludeSubteams}`;
      return [key, { toolId: tool.id, subject }];
    }),
  );
}

/** The `400` of a member of the document that does not fit the server, at the member it names. */
function invalid(path: readonly (string | number)[], message: string): IRequestError {
  return {
    code: "invalid_request",
    detail: "The request does not match the API document.",
    errors: [{ detail: message, source: { pointer: path.map((key) => `/${key}`).join("") } }],
  };
}
