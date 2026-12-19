import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { ToolPermissionCheck } from "../interfaces/ToolPermissionCheck.ts";
import type { ToolPermissionSubject } from "../interfaces/ToolPermissionSubject.ts";
import { mcpGatewayQueryKey } from "../services/mcpGatewayQueryKey.ts";
import { useMcpGatewayClient } from "./useMcpGatewayClient.ts";
import { valueOrThrow } from "../services/valueOrThrow.ts";

/** Whether a person or agent may call a tool now, and why not (`GET /v1/tools/{id}/permission-check`). */
export function useToolPermissionCheck(
  toolId: string,
  subject: ToolPermissionSubject,
): UseQueryResult<ToolPermissionCheck> {
  const { client, ...scope } = useMcpGatewayClient();
  return useQuery({
    queryKey: mcpGatewayQueryKey(scope, "permissions", "checkTool", toolId, subject),
    queryFn: async ({ signal }) =>
      valueOrThrow(await client.permissions.checkTool(toolId, subject, { signal })),
  });
}
