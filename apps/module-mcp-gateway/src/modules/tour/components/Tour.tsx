import type { ReactElement } from "react";
import { GatewayScope } from "../../../components/GatewayScope.tsx";
import { useTourControls } from "../hooks/useTourControls.ts";
import { TourFinished } from "./TourFinished.tsx";
import { TourLoadFailed } from "./TourLoadFailed.tsx";
import { TourResume } from "./TourResume.tsx";
import { TourStart } from "./TourStart.tsx";
import { TourStep } from "./TourStep.tsx";

/**
 * The guided tour through the console. It belongs to the layout around the
 * pages, so it stays while the pages change, and shows nothing until
 * somebody starts it.
 * @returns The card of the tour, or nothing.
 */
export function Tour(): ReactElement {
  return (
    <GatewayScope>
      <TourPanel />
    </GatewayScope>
  );
}

/** What the tour shows now. */
function TourPanel() {
  const controls = useTourControls();
  switch (controls.view) {
    case "start":
      return <TourStart controls={controls} />;
    case "resume":
      return <TourResume controls={controls} />;
    case "step":
      return <TourStep controls={controls} />;
    case "finished":
      return <TourFinished controls={controls} />;
    case "failed":
      return <TourLoadFailed controls={controls} />;
    default:
      return null;
  }
}
