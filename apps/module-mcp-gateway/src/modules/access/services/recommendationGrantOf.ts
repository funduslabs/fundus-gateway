import type { IRecommendedPermission, IRecommendedPermissionGrant } from "@fundusstack/mcp-gateway-sdk";
import type { ISubject } from "../../../interfaces/ISubject.ts";

/**
 * The grant of a recommendation to one team or user.
 * @param recommendation The recommendation.
 * @param subject The team or user who receives it; a recommendation is never applied to a service account.
 * @param shouldIncludeSubteams Whether a team grant reaches the members of its subteams too.
 * @returns The grant to apply.
 */
export function recommendationGrantOf(
  recommendation: IRecommendedPermission,
  subject: ISubject,
  shouldIncludeSubteams: boolean,
): IRecommendedPermissionGrant {
  return {
    recommendation: recommendation.recommendation,
    grantees: [
      subject.type === "team"
        ? { type: "team", id: subject.id, includeSubteams: shouldIncludeSubteams }
        : { type: "user", id: subject.id },
    ],
  };
}
