import type { ITourStep } from "@fundusstack/gateway-sdk/contracts";
import { useUsage } from "@fundusstack/module-sdk";
import { useMemo, useRef } from "react";
import { TOUR_FLOW } from "../constants/TOUR_FLOW.ts";
import type { ITourReports } from "../interfaces/ITourReports.ts";

/** How long ago a flow began; 0 when it began on a page load that is gone. */
function durationSince(startedAt: number | undefined): number {
  return startedAt === undefined ? 0 : performance.now() - startedAt;
}

/**
 * Reports the way through the tour as usage events: one flow for the whole
 * tour and one for each step (`tour_<step>`). No event has the focus the
 * person chose, though some steps belong to one focus only.
 * @returns What reports each way on, the same object on every render.
 */
export function useTourReports(): ITourReports {
  const { reportAction } = useUsage();
  const tourStartedAt = useRef<number>(undefined);
  const stepStartedAt = useRef<number>(undefined);
  return useMemo(() => {
    function reach(step: ITourStep) {
      stepStartedAt.current = performance.now();
      reportAction({ name: "flow_started", flow: `tour_${step}` });
    }
    function end(name: "flow_succeeded" | "flow_cancelled", step: ITourStep) {
      reportAction({ name, flow: `tour_${step}`, durationMs: durationSince(stepStartedAt.current) });
    }
    function endTour(name: "flow_succeeded" | "flow_cancelled", step: ITourStep) {
      end(name, step);
      reportAction({ name, flow: TOUR_FLOW, durationMs: durationSince(tourStartedAt.current) });
    }
    return {
      begin: (step) => {
        tourStartedAt.current = performance.now();
        reportAction({ name: "flow_started", flow: TOUR_FLOW });
        reach(step);
      },
      goOn: (from, to) => {
        end("flow_succeeded", from);
        reach(to);
      },
      goBack: reach,
      leave: (step) => endTour("flow_cancelled", step),
      finish: (step) => endTour("flow_succeeded", step),
    };
  }, [reportAction]);
}
