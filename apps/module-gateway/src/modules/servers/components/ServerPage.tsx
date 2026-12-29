import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { useServer } from "@fundusstack/gateway-sdk/react";
import { Button } from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { StopButton } from "../../../components/StopButton.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import type { IServerPageProps } from "../interfaces/IServerPageProps.ts";
import { ServerDetail } from "./ServerDetail.tsx";
import { ServersBreadcrumb } from "./ServersBreadcrumb.tsx";
import { ServerStatusAction } from "./ServerStatusAction.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.servers.detail`. */
const DETAIL = "pages.servers.detail";

/**
 * One server: what it is and where it stands, with the next step to take,
 * and in tabs its overview, its tools with their pinned definitions, its
 * credential configuration (never a value), the virtual servers that use
 * it and its approval history. Approvers block and unblock it here; they
 * may open the page without managing servers, which hides what only
 * managers may read.
 * @param props The server the page shows.
 * @returns The page.
 */
export function ServerPage({ serverId }: IServerPageProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.servers}
      anyPermission={[PERMISSIONS.manageServers, PERMISSIONS.approveServers]}
      textKey="servers"
      title={<ServerTitle serverId={serverId} />}
      description={i18n.fixed(`${DETAIL}.description`)}
      breadcrumb={<ServersBreadcrumb current={<ServerTitle serverId={serverId} />} />}
      actions={<ServerActions serverId={serverId} />}
    >
      <ServerDetail serverId={serverId} />
    </ConsolePage>
  );
}

/** The name, once it is read. */
function ServerTitle({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const server = useServer(serverId);
  return <>{server.data?.name ?? i18n.fixed(`${DETAIL}.title`)}</>;
}

/**
 * Who has access to it; block or unblock, for approvers, while the server
 * is approved or blocked; and its kill switch, for people who may stop it.
 */
function ServerActions({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const server = useServer(serverId);
  const inEffect = useKillSwitchesInEffect({ server: [serverId], scope: ["server"] });
  if (server.data === undefined) return null;
  const stop = inEffect.data?.[0];
  return (
    <>
      <Button asChild variant="secondary">
        <Link to={path(consoleAreas.access, "servers", serverId)}>{i18n.fixed(`${DETAIL}.access`)}</Link>
      </Button>{" "}
      <ServerStatusAction server={server.data} />{" "}
      {server.data.status === "approved" || stop !== undefined ? (
        <StopButton target={{ scope: "server", serverId, name: server.data.name }} inEffect={stop} />
      ) : null}
    </>
  );
}
