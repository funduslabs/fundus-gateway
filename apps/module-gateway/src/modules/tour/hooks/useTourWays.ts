import type { ITourPlace } from "@fundusstack/gateway-sdk";
import type { ITourCardState } from "../interfaces/ITourCardState.ts";
import type { ITourWays } from "../interfaces/ITourWays.ts";
import { useLeftTourToast } from "./useLeftTourToast.ts";
import { useTourPage } from "./useTourPage.ts";
import { useTourReports } from "./useTourReports.ts";

/**
 * Follows a way through the tour once its place is stored: reports it as a
 * usage event and shows the page of the step, the end or that the tour was
 * left. What was not stored is not reported.
 * @param card What the card shows.
 * @returns What to do for each way.
 */
export function useTourWays({ show, close }: Pick<ITourCardState, "show" | "close">): ITourWays {
  const pages = useTourPage();
  const reports = useTourReports();
  const showLeftToast = useLeftTourToast();
  function open({ step }: ITourPlace) {
    show("none");
    pages.open(step);
  }
  return {
    begun: (place) => {
      reports.begin(place.step);
      open(place);
    },
    moved: (place, by, from) => {
      if (by > 0 && from !== undefined) reports.goOn(from, place.step);
      else reports.goBack(place.step);
      open(place);
    },
    left: ({ step }) => {
      reports.leave(step);
      close();
      showLeftToast();
    },
    finished: ({ step }) => {
      reports.finish(step);
      show("finished");
    },
  };
}
