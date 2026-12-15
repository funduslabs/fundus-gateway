import type { Server } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@funduslabs/module-sdk";
import { StatusIndicator } from "@funduslabs/ui";
import { serverStatusTone } from "./serverStatus.ts";

/** A server's status as a labelled LED. */
export function ServerStatus({ status }: { readonly status: Server["status"] }) {
  const { i18n } = usePlatform();
  return (
    <StatusIndicator tone={serverStatusTone[status]}>
      {i18n.t(`pages.servers.status.${status}`)}
    </StatusIndicator>
  );
}
