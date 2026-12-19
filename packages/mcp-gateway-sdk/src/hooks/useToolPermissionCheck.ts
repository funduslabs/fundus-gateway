import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { IToolPermissionCheck } from "../interfaces/IToolPermissionCheck.ts";
import type { IToolPermissionSubject } from "../interfaces/IToolPermissionSubject.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/**
 * Whether a person or agent may call a tool now, and why not (`GET /v1/tools/{id}/permission-check`).
 *
 * @param toolId - The id of the tool to check.
 * @param subject - The person or service account who would call it.
 * @returns The query of the check; `apiErrorOf(query.error)` tells why it failed.
 */
export function useToolPermissionCheck(
  toolId: string,
  subject: IToolPermissionSubject,
): UseQueryResult<IToolPermissionCheck> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "checkTool", toolId, subject),
    queryFn: async ({ signal }) =>
      valueOrThrow(await client.permissions.checkTool(toolId, subject, { signal })),
  });
}
