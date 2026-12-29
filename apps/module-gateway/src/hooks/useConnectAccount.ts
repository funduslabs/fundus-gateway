import { useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { useUsage } from "@fundusstack/module-sdk";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { CONNECT_FLOW } from "../constants/CONNECT_FLOW.ts";
import type { IUseConnectAccountResult } from "../interfaces/IUseConnectAccountResult.ts";

/** The key of every connection attempt, so only one at a time sends the browser away. */
const CONNECT_ACCOUNT = ["gateway", "connect-account"] as const;

/**
 * Starts connecting the person's account to the target system of a server
 * that needs a personal connection (`oauth_per_person`) and sends
 * the browser there; the gateway returns it to My connections. `connect`
 * navigates only while the component that started it is mounted, so a
 * late answer does not pull the person off the page they moved to, and
 * `isBusy` is true while any attempt runs, so attempts do not compete.
 * It reports the start of the flow and a refusal of the gateway; My
 * connections reports how it ended at the target system.
 * @param serverId The server whose target system the account connects to.
 * @returns Where this component's attempt stands, `isBusy`, and `connect`, which starts an attempt.
 */
export function useConnectAccount(serverId: string): IUseConnectAccountResult {
  const { client } = useGatewayClient();
  const { reportAction } = useUsage();
  const mutation = useMutation({
    mutationKey: CONNECT_ACCOUNT,
    mutationFn: async () => valueOrThrow(await client.connections.create(serverId)),
    onError: (error) => reportAction({ name: "flow_failed", flow: CONNECT_FLOW, error }),
  });
  const isBusy = useIsMutating({ mutationKey: CONNECT_ACCOUNT }) > 0;
  const connect = () => {
    if (isBusy) return;
    reportAction({ name: "flow_started", flow: CONNECT_FLOW });
    // Callbacks of `mutate` do not run once the component is gone.
    mutation.mutate(undefined, {
      onSuccess: (authorization) => window.location.assign(authorization.authorizationUrl),
    });
  };
  return { isPending: mutation.isPending, isError: mutation.isError, error: mutation.error, isBusy, connect };
}
