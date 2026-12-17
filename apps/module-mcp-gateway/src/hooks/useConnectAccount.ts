import { useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { useIsMutating, useMutation } from "@tanstack/react-query";

/** The key of every connection attempt, so only one at a time sends the browser away. */
const CONNECT_ACCOUNT = ["mcp-gateway", "connect-account"] as const;

/**
 * Starts connecting the person's account to the target system of a server
 * that needs a personal connection (`oauth_per_person`) and sends
 * the browser there; the gateway returns it to My connections. `connect`
 * navigates only while the component that started it is mounted, so a
 * late answer does not pull the person off the page they moved to, and
 * `busy` is true while any attempt runs, so attempts do not compete.
 * @param serverId The server whose target system the account connects to.
 * @returns The mutation, `busy`, and `connect`, which starts an attempt.
 */
export function useConnectAccount(serverId: string) {
  const { client } = useMcpGatewayClient();
  const mutation = useMutation({
    mutationKey: CONNECT_ACCOUNT,
    mutationFn: async () => valueOrThrow(await client.connections.create(serverId)),
  });
  const busy = useIsMutating({ mutationKey: CONNECT_ACCOUNT }) > 0;
  const connect = () => {
    if (busy) return;
    // Callbacks of `mutate` do not run once the component is gone.
    mutation.mutate(undefined, {
      onSuccess: (authorization) => window.location.assign(authorization.authorizationUrl),
    });
  };
  return { ...mutation, busy, connect };
}
