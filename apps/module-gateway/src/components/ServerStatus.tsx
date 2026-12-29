import { StatusIndicator } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { serverStatusTone } from "../constants/serverStatusTone.ts";
import { useI18n } from "../hooks/useI18n.ts";
import type { IServerStatusProps } from "../interfaces/IServerStatusProps.ts";

/**
 * A server's status as a labelled LED.
 * @param props The status.
 * @returns The LED with its label.
 */
export function ServerStatus({ status }: IServerStatusProps): ReactElement {
  const i18n = useI18n();
  return (
    <StatusIndicator tone={serverStatusTone[status]}>
      {i18n.fixed(`pages.servers.status.${status}`)}
    </StatusIndicator>
  );
}
