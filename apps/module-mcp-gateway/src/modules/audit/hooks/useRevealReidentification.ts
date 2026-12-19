import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { IUseRevealReidentificationArgs } from "../interfaces/IUseRevealReidentificationArgs.ts";
import type { IUseRevealReidentificationResult } from "../interfaces/IUseRevealReidentificationResult.ts";

/**
 * The requester's reveal of an approved re-identification request. Not a
 * mutation: TanStack's mutation cache would hold the identity for its
 * subscribers. Only the request, never the identity, goes into the query
 * cache; the identity goes to `onRevealed` alone.
 * @param args The request and what to do with the answer.
 * @returns The state of the reveal and the function that starts it.
 */
export function useRevealReidentification({
  reidentificationId,
  onRevealed,
  onAnswered,
}: IUseRevealReidentificationArgs): IUseRevealReidentificationResult {
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<unknown>(undefined);
  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") });
  const reveal = async () => {
    setIsPending(true);
    setError(undefined);
    const answer = await client.reidentifications.reveal(reidentificationId);
    onAnswered();
    if (answer.isOk) {
      onRevealed(answer.value);
      // Only the request, never the identity, goes into the query cache.
      queryClient.setQueryData(
        mcpGatewayQueryKey(scope, "reidentifications", "get", answer.value.reidentification.id),
        answer.value.reidentification,
      );
    } else {
      setError(answer.error);
    }
    refresh();
    setIsPending(false);
  };
  return { isPending, error, reveal };
}
