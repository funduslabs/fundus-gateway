import { Text } from "@fundusstack/module-sdk/components";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IToolCountProps } from "../interfaces/IToolCountProps.ts";
import type { ReactElement } from "react";

/**
 * The number of tools the server's last discovery found.
 * @param props The server.
 * @returns The number, "Not yet" before the first discovery, or nothing while the tools are read.
 */
export function ToolCount({ server }: IToolCountProps): ReactElement | null {
  const i18n = useI18n();
  const tools = useAllServerTools(server.id);
  if (server.discoveredAt === null)
    return <Text tone="muted">{i18n.fixed("pages.servers.notDiscovered")}</Text>;
  if (tools.data === undefined) return null;
  return <>{i18n.t("pages.servers.toolCount", { count: tools.data.length })}</>;
}
