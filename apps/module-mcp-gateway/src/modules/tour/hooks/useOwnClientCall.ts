import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { CALL_POLL_MS } from "../constants/CALL_POLL_MS.ts";

/** The label of a call from the console, which the tour made itself. */
const CONSOLE = "Console";

/** How many of the newest calls are looked at. */
const NEWEST = 10;

/**
 * Notices the first call of an MCP client that comes in while the tour
 * waits for it: a record of the audit log that was not there before. The
 * log names nobody, so a colleague's call at the same moment counts too.
 * Without `mcp-gateway.read_audit` nothing is read.
 * @param isWaiting Whether the tour waits for a call.
 * @param onCall Called once when a call came in.
 * @returns Whether the tour can notice a call.
 */
export function useOwnClientCall(isWaiting: boolean, onCall: () => void): boolean {
  const { client, ...scope } = useMcpGatewayClient();
  const { permissions } = usePlatform();
  const canNotice = permissions.has(PERMISSIONS.readAudit);
  const known = useRef<string | null | undefined>(undefined);
  const newest = useQuery({
    queryKey: mcpGatewayQueryKey(scope, "tour", "newest-call"),
    queryFn: async ({ signal }) => {
      const page = valueOrThrow(
        await client.auditRecords.page({
          filter: { decision: ["allowed", "observed"] },
          sort: "-startedAt",
          pageSize: NEWEST,
          signal,
        }),
      );
      return page.items.find((record) => record.client !== null && record.client !== CONSOLE)?.id ?? null;
    },
    enabled: isWaiting && canNotice,
    refetchInterval: CALL_POLL_MS,
    gcTime: 0,
  }).data;
  useEffect(() => {
    if (newest === undefined || newest === known.current) return;
    const isFirstLook = known.current === undefined;
    known.current = newest;
    if (!isFirstLook && newest !== null) onCall();
  }, [newest, onCall]);
  return canNotice;
}
