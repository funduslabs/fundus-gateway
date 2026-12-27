import type { IGatewayQueryScope } from "@fundusstack/gateway-sdk/react";

/** Whose answers events refetch. */
export interface IGatewayEventsProps {
  /** The tenant and principal whose cached answers of the gateway are refetched. */
  readonly scope: IGatewayQueryScope;
}
