import { useMcpGatewayClient } from "@funduslabs/mcp-gateway-sdk/react";
import { useMutation } from "@tanstack/react-query";

/**
 * Starts connecting the person's account to the target system of a server
 * that needs a personal connection (`oauth_per_person`, ADR 0025) and sends
 * the browser there; the gateway returns it to My connections.
 */
export function useConnectAccount(serverId: string) {
  const { client } = useMcpGatewayClient();
  return useMutation({
    mutationFn: () => client.connections.authorize(serverId),
    onSuccess: (authorization) => {
      window.location.assign(authorization.authorizationUrl);
    },
  });
}
