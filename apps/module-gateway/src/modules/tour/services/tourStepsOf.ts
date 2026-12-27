import { TOUR_STEPS, type ITourFocus, type ITourStep } from "@fundusstack/gateway-sdk/contracts";
import type { PlatformPermissions } from "@fundusstack/module-sdk";
import { TOUR_PAGES } from "../constants/TOUR_PAGES.ts";

/**
 * The steps of a focus whose pages the person may open, in order.
 * @param focus What the person wants to see.
 * @param granted The person's tenant-wide permissions.
 * @returns The steps.
 */
export function tourStepsOf(focus: ITourFocus, granted: PlatformPermissions): readonly ITourStep[] {
  return TOUR_STEPS[focus].filter((step) =>
    TOUR_PAGES[step].permissions.every((permission) => granted.has(permission)),
  );
}
