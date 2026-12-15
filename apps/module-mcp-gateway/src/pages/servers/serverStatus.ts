import type { Server } from "@fundusstack/mcp-gateway-sdk";
import type { StatusIndicatorProps } from "@funduslabs/ui";

/** The tone of a server's status: green only for what is available. */
export const serverStatusTone: Readonly<Record<Server["status"], NonNullable<StatusIndicatorProps["tone"]>>> =
  {
    discovery_pending: "warning",
    pending_approval: "warning",
    approved: "success",
    rejected: "danger",
    blocked: "danger",
  };

/** The status filters of the list, with the statuses each matches. */
export const serverStatusFilters = {
  all: undefined,
  attention: ["discovery_pending", "pending_approval"],
  approved: ["approved"],
  blocked: ["blocked"],
  rejected: ["rejected"],
} as const satisfies Record<string, readonly Server["status"][] | undefined>;

export type ServerStatusFilter = keyof typeof serverStatusFilters;

/** The status filter the URL's search parameters name in `status`; `all` for none or an unknown one. */
export function serverStatusFilterOf(search: Readonly<Record<string, unknown>>): ServerStatusFilter {
  const named = search["status"];
  return typeof named === "string" && Object.hasOwn(serverStatusFilters, named)
    ? (named as ServerStatusFilter)
    : "all";
}
