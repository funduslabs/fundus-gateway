import { Alert } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import type { IServerStoppedProps } from "../interfaces/IServerStoppedProps.ts";
import type { ReactElement } from "react";

/**
 * Says that a kill switch stops the server, and why, to people who may read kill switches.
 * @param props The server.
 * @returns The alert, or nothing while no kill switch stops the server.
 */
export function ServerStopped({ serverId }: IServerStoppedProps): ReactElement | null {
  const i18n = useI18n();
  const inEffect = useKillSwitchesInEffect({ server: [serverId], scope: ["server"] });
  const stop = inEffect.data?.[0];
  if (stop === undefined) return null;
  return (
    <Alert tone="danger" title={i18n.fixed("pages.access.server.stoppedTitle")}>
      {i18n.t("pages.access.decision.stoppedServer", { reason: stop.reason })}
    </Alert>
  );
}
