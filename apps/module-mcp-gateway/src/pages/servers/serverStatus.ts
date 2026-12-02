import type { Server } from "@funduslabs/mcp-gateway-sdk";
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
