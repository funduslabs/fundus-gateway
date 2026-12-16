import type { RecommendedPermission, RecommendedPermissionGrant } from "@fundusstack/mcp-gateway-sdk";
import type { Subject } from "../../../interfaces/Subject.ts";

/**
 * The grant of a recommendation to one team or user.
 * @param recommendation The recommendation.
 * @param subject The team or user who receives it; a recommendation is never applied to a service account.
 * @param includeSubteams Whether a team grant reaches the members of its subteams too.
 * @returns The grant to apply.
 */
export function recommendationGrantOf(
  recommendation: RecommendedPermission,
  subject: Subject,
  includeSubteams: boolean,
): RecommendedPermissionGrant {
  return {
    recommendation: recommendation.recommendation,
    grantees: [
      subject.type === "team"
        ? { type: "team", id: subject.id, includeSubteams }
        : { type: "user", id: subject.id },
    ],
  };
}
