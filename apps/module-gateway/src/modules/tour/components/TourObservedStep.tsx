import { Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/**
 * The step about observe mode, which says how it works when no server is in it any more.
 * @returns The text.
 */
export function TourObservedStep(): ReactElement {
  const i18n = useI18n();
  const servers = useAllServers();
  const isGone = servers.data !== undefined && !servers.data.some(({ isObserved }) => isObserved);
  return <Text>{i18n.fixed(`tour.steps.observed.${isGone ? "changed" : "text"}`)}</Text>;
}
