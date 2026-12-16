import { mcpGatewayQueryKey, type McpGatewayQueryScope } from "@fundusstack/mcp-gateway-sdk/react";
import { useEvents } from "@funduslabs/module-sdk";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

/**
 * The gateway's events as the realtime channel of fundus-platform 0.2 forwards
 * them: in the earlier format, `mcp_gateway.server_registered` for
 * `mcp-gateway.server.registered`; module-sdk 0.3 refuses a wildcard of a
 * slug with a hyphen. `mcp-gateway.*` with platform 0.7 (FUN-279).
 */
const GATEWAY_EVENTS = "mcp_gateway.*";

/** How long events are collected before the gateway's answers are refetched once. */
export const eventRefetchDelayMs = 500;

/**
 * Refetches the gateway's answers of this session (and no other tenant's or
 * principal's) after events of the gateway arrive: changes
 * of state, never calls, which go only to the audit log. Events within
 * `eventRefetchDelayMs`, such as those of a bulk change, cause one refetch,
 * and a refetch that is already running is not restarted. The realtime channel may miss events, so they
 * only trigger a refetch through the API; they are never read as data.
 */
export function useGatewayEvents(scope: McpGatewayQueryScope): void {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queryKey = mcpGatewayQueryKey(scope);
  useEvents(GATEWAY_EVENTS, () => {
    timer.current ??= setTimeout(() => {
      timer.current = undefined;
      void queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false });
    }, eventRefetchDelayMs);
  });
  useEffect(() => () => clearTimeout(timer.current), []);
}
