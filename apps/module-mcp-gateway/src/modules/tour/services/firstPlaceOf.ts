import type { ITourFocus } from "@fundusstack/mcp-gateway-contracts";
import type { ITourPlace } from "@fundusstack/mcp-gateway-sdk";
import type { PlatformPermissions } from "@fundusstack/module-sdk";
import { tourStepsOf } from "./tourStepsOf.ts";

/**
 * Where a tour starts.
 * @param focus What the person wants to see.
 * @param granted Their tenant-wide permissions.
 * @returns The first step they are shown, without a call of their own yet.
 */
export function firstPlaceOf(focus: ITourFocus, granted: PlatformPermissions): ITourPlace | undefined {
  const [step] = tourStepsOf(focus, granted);
  return step === undefined ? undefined : { status: "running", focus, step, call: "none" };
}
