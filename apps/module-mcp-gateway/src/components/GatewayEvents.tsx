import { eventTypes } from "@fundusstack/mcp-gateway-contracts";
import { mcpGatewayQueryKey } from "@fundusstack/mcp-gateway-sdk/react";
import { type IServerEvent, serverEvent, useEvent } from "@fundusstack/module-sdk";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactElement, useEffect, useMemo, useRef } from "react";
import { EVENT_REFETCH_DELAY_MS } from "../constants/EVENT_REFETCH_DELAY_MS.ts";
import type { IGatewayEventsProps } from "../interfaces/IGatewayEventsProps.ts";

/**
 * Refetches the gateway's answers of this session (and no other tenant's or
 * principal's) after events of the gateway arrive, one listener per type of
 * `eventTypes` of the contracts package: changes of state, never
 * calls, which go only to the audit log. Events within
 * `EVENT_REFETCH_DELAY_MS`, such as those of a bulk change, cause one refetch,
 * and a refetch that is already running is not restarted. The realtime
 * channel may miss events, so they only trigger a refetch through the API;
 * they are never read as data.
 * @param props The tenant and principal whose answers are refetched.
 * @returns One listener per event type, rendering nothing.
 */
export function GatewayEvents({ scope }: IGatewayEventsProps): ReactElement[] {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queryKey = mcpGatewayQueryKey(scope);
  // Modules receive server events by type, without wildcards.
  const events = useMemo(() => eventTypes.map((type) => serverEvent(type)), []);
  useEffect(() => () => clearTimeout(timer.current), []);
  function handleEvent() {
    timer.current ??= setTimeout(() => {
      timer.current = undefined;
      void queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false });
    }, EVENT_REFETCH_DELAY_MS);
  }
  return events.map((event) => <GatewayEvent key={event.id} event={event} onEvent={handleEvent} />);
}

/** Calls `onEvent` whenever `event` arrives. */
function GatewayEvent({
  event,
  onEvent,
}: {
  readonly event: IServerEvent<unknown>;
  readonly onEvent: () => void;
}) {
  useEvent(event, onEvent);
  return null;
}
