import { useState } from "react";
import { focusHeading } from "../../../services/focusHeading.ts";
import type { ITourCardState } from "../interfaces/ITourCardState.ts";

/**
 * What the person asked the tour's card for. It lasts as long as the page
 * is loaded; how far they got is the service's.
 * @returns What was asked for and how to change it.
 */
export function useTourCard(): ITourCardState {
  const [asked, setAsked] = useState<ITourCardState["asked"]>("none");
  const [hasMoved, setHasMoved] = useState(false);
  return {
    asked,
    hasMoved,
    show: (next) => {
      setHasMoved(true);
      setAsked(next);
    },
    close: () => {
      setAsked("none");
      focusHeading();
    },
  };
}
