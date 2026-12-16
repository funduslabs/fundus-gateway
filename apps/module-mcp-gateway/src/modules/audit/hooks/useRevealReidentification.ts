import type { RevealedReidentification } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

/** The request to reveal and what to do with the answer. */
interface IUseRevealReidentificationArgs {
  /** The approved re-identification request. */
  readonly reidentificationId: string;
  /** Called with the identity once the gateway revealed it. */
  readonly onRevealed: (revealed: RevealedReidentification) => void;
  /** Called once the gateway answered, before `onRevealed` or the error. */
  readonly onAnswered: () => void;
}

/** A reveal: whether it runs, its refusal, and the function that starts it. */
interface IRevealReidentification {
  /** Whether a reveal runs. */
  readonly pending: boolean;
  /** The refusal of the last reveal, `undefined` while none failed. */
  readonly error: unknown;
  /** Reveals the identity. */
  readonly reveal: () => Promise<void>;
}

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
}: IUseRevealReidentificationArgs): IRevealReidentification {
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(undefined);
  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") });
  const reveal = async () => {
    setPending(true);
    setError(undefined);
    try {
      const answer = await client.reidentifications.reveal(reidentificationId);
      onAnswered();
      onRevealed(answer);
      // Only the request, never the identity, goes into the query cache.
      queryClient.setQueryData(
        mcpGatewayQueryKey(scope, "reidentifications", "get", answer.reidentification.id),
        answer.reidentification,
      );
      refresh();
    } catch (refused) {
      onAnswered();
      setError(refused);
      refresh();
    } finally {
      setPending(false);
    }
  };
  return { pending, error, reveal };
}
