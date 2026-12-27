import type { IStatusIndicatorProps } from "@fundusstack/module-sdk/components";
import type { ICatalogToolState } from "../interfaces/ICatalogToolState.ts";

/** The tone of each state of a tool. */
export const CATALOG_TOOL_TONES: Record<ICatalogToolState, NonNullable<IStatusIndicatorProps["tone"]>> = {
  ready: "success",
  connect: "warning",
  permission_missing: "neutral",
  awaiting_approval: "warning",
  stopped: "danger",
  unavailable: "danger",
  server_unavailable: "danger",
};
