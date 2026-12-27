import { computeEtag } from "@fundusstack/server-sdk/http";
import type { IRecommendedPermissionResource } from "../interfaces/IRecommendedPermissionResource.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serverResourceOf } from "./serverResourceOf.ts";

/**
 * The strong `ETag` of a server's recommended permissions as resolved now:
 * of the server's version and of every recommendation with its tools, so a
 * changed server, catalog or tool list changes it.
 *
 * @param server - The server's row, whose resource stands for its version.
 * @param recommendations - The server's recommended permissions as resolved now.
 * @returns The strong `ETag`.
 */
export function recommendationsEtagOf(
  server: IServerRow,
  recommendations: readonly IRecommendedPermissionResource[],
): string {
  return computeEtag({ server: computeEtag(serverResourceOf(server)), recommendations });
}
