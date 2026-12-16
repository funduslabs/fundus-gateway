import type { IStatusIndicatorProps } from "@fundusstack/ui";
import type { CatalogToolState } from "../interfaces/CatalogToolState.ts";

/** The tone of each state of a tool. */
export const catalogToolTones: Record<CatalogToolState, NonNullable<IStatusIndicatorProps["tone"]>> = {
  ready: "success",
  connect: "warning",
  permission_missing: "neutral",
  awaiting_approval: "warning",
  stopped: "danger",
  unavailable: "danger",
  server_unavailable: "danger",
};
