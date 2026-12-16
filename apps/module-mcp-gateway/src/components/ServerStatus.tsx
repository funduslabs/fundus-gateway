import type { Server } from "@fundusstack/mcp-gateway-sdk";
import { StatusIndicator } from "@fundusstack/ui";
import { serverStatusTone } from "../services/serverStatus.ts";
import { useI18n } from "../providers/i18n.tsx";

/** A server's status as a labelled LED. */
export function ServerStatus({ status }: { readonly status: Server["status"] }) {
  const i18n = useI18n();
  return (
    <StatusIndicator tone={serverStatusTone[status]}>
      {i18n.t(`pages.servers.status.${status}`)}
    </StatusIndicator>
  );
}
