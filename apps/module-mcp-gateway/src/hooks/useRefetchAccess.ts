import { useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { refetchAccess } from "../services/refetchAccess.ts";

/**
 * `refetchAccess` for the session's gateway queries.
 * @returns A function that refetches everything a change of access changes.
 */
export function useRefetchAccess(): () => Promise<void> {
  const scope = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return () => refetchAccess(queryClient, scope);
}
