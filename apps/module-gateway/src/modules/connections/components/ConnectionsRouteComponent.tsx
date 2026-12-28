import { useSearch } from "@tanstack/react-router";
import { ConnectionsPage } from "./ConnectionsPage.tsx";
import type { ReactElement } from "react";

/** A server id as the gateway writes it; anything else in the query is ignored. */
const SERVER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

/** A code as the gateway writes it into `error` and `discovery`. */
const CODE = /^[a-z_]{1,64}$/u;

/** A query value as text, when it is one. */
function textOf(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * `/gateway/connections`: the query the gateway links and returns to.
 * @returns The page with the valid values of the query.
 */
export function ConnectionsRouteComponent(): ReactElement {
  const search: Record<string, unknown> = useSearch({ strict: false });
  const serverId = textOf(search["server"]);
  const connectedServerId = textOf(search["connected"]);
  const error = textOf(search["error"]);
  const discovery = textOf(search["discovery"]);
  return (
    <ConnectionsPage
      {...(serverId !== undefined && SERVER_ID.test(serverId) ? { serverId } : {})}
      {...(connectedServerId !== undefined && SERVER_ID.test(connectedServerId) ? { connectedServerId } : {})}
      {...(error !== undefined && CODE.test(error) ? { error } : {})}
      {...(discovery !== undefined && CODE.test(discovery) ? { discovery } : {})}
    />
  );
}
