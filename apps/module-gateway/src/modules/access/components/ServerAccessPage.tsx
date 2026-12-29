import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { useServer } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, EmptyState, NavigationIcon, Spinner } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { StopButton } from "../../../components/StopButton.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import type { ReactElement } from "react";
import type { IServerAccessPageProps } from "../interfaces/IServerAccessPageProps.ts";
import { AccessBreadcrumb } from "./AccessBreadcrumb.tsx";
import { ServerAccessDetail } from "./ServerAccessDetail.tsx";

/** Texts of `pages.access.server`. */
const SERVER = "pages.access.server";

/** Who opens a server's access: whoever grants, switches observe mode or stops it. */
const serverAccessPermissions = [
  PERMISSIONS.manageServers,
  PERMISSIONS.approveServers,
  stopPermission,
] as const;

/**
 * Who has access to one server and its tools, and what stops it: the
 * grants with grant and revoke, the template's recommended permissions,
 * observe mode with what enforcement would have blocked, and the kill
 * switch of the server and of each tool.
 * @param props The server's id.
 * @returns The page.
 */
export function ServerAccessPage({ serverId }: IServerAccessPageProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.access}
      anyPermission={serverAccessPermissions}
      textKey="access"
      title={<ServerTitle serverId={serverId} />}
      description={i18n.fixed(`${SERVER}.description`)}
      breadcrumb={<AccessBreadcrumb current={<ServerTitle serverId={serverId} />} />}
      actions={<ServerActions serverId={serverId} />}
    >
      <ServerAccess serverId={serverId} />
    </ConsolePage>
  );
}

/** The server's name once read, else the page's title. */
function ServerTitle({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const server = useServer(serverId);
  return <>{server.data?.name ?? i18n.fixed(`${SERVER}.title`)}</>;
}

/** The kill switch of the server and the way to its page. */
function ServerActions({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const server = useServer(serverId);
  const inEffect = useKillSwitchesInEffect({ server: [serverId] });
  if (server.data === undefined) return null;
  const serverStop = inEffect.data?.find((killSwitch) => killSwitch.scope === "server");
  return (
    <>
      {granted.has(PERMISSIONS.manageServers) || granted.has(PERMISSIONS.approveServers) ? (
        <Button asChild variant="secondary">
          <RouterLink to={path(consoleAreas.servers, serverId)}>
            {i18n.fixed(`${SERVER}.openServer`)}
          </RouterLink>
        </Button>
      ) : null}{" "}
      {server.data.status === "approved" || serverStop !== undefined ? (
        <StopButton target={{ scope: "server", serverId, name: server.data.name }} inEffect={serverStop} />
      ) : null}
    </>
  );
}

/** The server's access once read, a spinner until then, or why it could not be read. */
function ServerAccess({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const server = useServer(serverId);
  if (server.data === undefined) {
    if (server.isError) return <ServerMissing error={server.error} />;
    return <Spinner label={i18n.t(`${SERVER}.loading`)} />;
  }
  return <ServerAccessDetail server={server.data} />;
}

/** Why the server could not be read: it does not exist, or the request failed. */
function ServerMissing({ error }: { readonly error: unknown }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <RouterLink to={path(consoleAreas.access)}>{i18n.fixed("pages.access.back")}</RouterLink>
    </Button>
  );
  const refusal = apiErrorOf(error);
  if (refusal?.status === 404 || refusal?.code === "bad_request") {
    return (
      <EmptyState
        icon={<NavigationIcon name="server" />}
        title={i18n.fixed("pages.servers.detail.notFoundTitle")}
        description={i18n.fixed("pages.servers.detail.notFoundDescription")}
        actions={back}
      />
    );
  }
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed("pages.servers.detail.loadFailedTitle")}
      actions={back}
    >
      {i18n.fixed("pages.access.loadFailedDescription")}
    </Alert>
  );
}
