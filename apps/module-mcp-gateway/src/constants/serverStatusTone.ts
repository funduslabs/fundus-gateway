import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import type { IStatusIndicatorProps } from "@fundusstack/module-sdk/components";

/** The tone of a server's status: green only for what is available. */
export const serverStatusTone: Readonly<
  Record<IServer["status"], NonNullable<IStatusIndicatorProps["tone"]>>
> = {
  discovery_pending: "warning",
  pending_approval: "warning",
  approved: "success",
  rejected: "danger",
  blocked: "danger",
};
