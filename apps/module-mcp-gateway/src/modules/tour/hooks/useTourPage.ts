import type { ITourStep } from "@fundusstack/mcp-gateway-contracts";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { TOUR_PAGES } from "../constants/TOUR_PAGES.ts";
import type { ITourPages } from "../interfaces/ITourPages.ts";

/**
 * Opens the pages of the tour's steps, and tells whether one is open.
 * @returns The function that opens a step's page, and the one that says whether it, or a page below it, is open.
 */
export function useTourPage(): ITourPages {
  const path = useConsolePath();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname.replace(/\/$/u, "") });
  const pathOf = (step: ITourStep) => {
    const { area, segment } = TOUR_PAGES[step];
    return path(area, ...(segment === undefined ? [] : [segment]));
  };
  return {
    open: (step) => void navigate({ to: pathOf(step), search: { ...TOUR_PAGES[step].search } }),
    isOpen: (step) =>
      pathname === pathOf(step) || (step !== "overview" && pathname.startsWith(`${pathOf(step)}/`)),
  };
}
