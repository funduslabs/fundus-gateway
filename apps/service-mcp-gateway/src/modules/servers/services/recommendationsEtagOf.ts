import { computeEtag } from "@funduslabs/server";
import type { RecommendedPermissionResource } from "../interfaces/RecommendedPermissionResource.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";

/**
 * The strong `ETag` of a server's recommended permissions as resolved now:
 * of the server's version and of every recommendation with its tools, so a
 * changed server, catalog or tool list changes it (ADR 0010 §7).
 */
export function recommendationsEtagOf(
  server: ServerRow,
  recommendations: readonly RecommendedPermissionResource[],
): string {
  return computeEtag({ server: computeEtag(serverResourceOf(server)), recommendations });
}
