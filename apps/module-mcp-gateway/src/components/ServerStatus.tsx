import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import { StatusIndicator } from "@fundusstack/ui";
import { serverStatusTone } from "../constants/serverStatusTone.ts";
import { useI18n } from "../hooks/useI18n.ts";

/**
 * A server's status as a labelled LED.
 * @param props The status.
 * @returns The LED with its label.
 */
export function ServerStatus({ status }: { readonly status: IServer["status"] }) {
  const i18n = useI18n();
  return (
    <StatusIndicator tone={serverStatusTone[status]}>
      {i18n.t(`pages.servers.status.${status}`)}
    </StatusIndicator>
  );
}
