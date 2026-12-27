import type { IStoppedOverview } from "@fundusstack/mcp-gateway-sdk";
import { useStoppedOverview } from "@fundusstack/mcp-gateway-sdk/react";
import { Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourStoppedStepProps } from "../interfaces/ITourStoppedStepProps.ts";

/**
 * A step about what is stopped or blocked, which says how it works when nothing is any more.
 * @param props The step.
 * @returns The text.
 */
export function TourStoppedStep({ step }: ITourStoppedStepProps): ReactElement {
  const i18n = useI18n();
  const stopped = useStoppedOverview();
  const count = step === "stopped" ? stoppedCountOf(stopped.data) : stopped.data?.blockedServers?.count;
  return <Text>{i18n.t(`tour.steps.${step}.${count === 0 ? "changed" : "text"}`)}</Text>;
}

/** How many kill switches are in effect; undefined until it is read, or where the person may not see them. */
function stoppedCountOf(stopped: IStoppedOverview | undefined): number | undefined {
  const killSwitches = stopped?.killSwitches ?? undefined;
  if (killSwitches === undefined) return undefined;
  return killSwitches.servers + killSwitches.tools + killSwitches.persons;
}
