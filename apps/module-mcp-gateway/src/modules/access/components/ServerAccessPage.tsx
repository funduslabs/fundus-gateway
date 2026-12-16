import { isFundusError } from "../../../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { KillSwitch, Server, Tool, VersionedServer } from "@fundusstack/mcp-gateway-sdk";
import { useServer } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  NavigationIcon,
  PageSection,
  Spinner,
  StatusIndicator,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink, useParams } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { StopButton } from "../../../components/StopButton.tsx";
import { ServerStatus } from "../../../components/ServerStatus.tsx";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import { useAllPermissions } from "../../../hooks/useAllPermissions.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import { AccessBreadcrumb } from "./AccessBreadcrumb.tsx";
import { GrantDialog } from "./GrantDialog.tsx";
import { GrantsTable } from "../../../components/GrantsTable.tsx";
import { ObserveModeSwitch } from "../../../components/ObserveModeSwitch.tsx";
import { RecommendedPermissionsSection } from "./RecommendedPermissionsSection.tsx";
import { WouldBeDenialsSection } from "./WouldBeDenialsSection.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.access.server`. */
const SERVER = "pages.access.server";

/** Who opens a server's access: whoever grants, switches observe mode or stops it. */
const serverAccessPermissions = [
  permissions.manageServers,
  permissions.approveServers,
  stopPermission,
] as const;

/** `/mcp-gateway/access/servers/$serverId`. */
export function ServerAccessRouteComponent() {
  const { serverId = "" } = useParams({ strict: false });
  return <ServerAccessPage serverId={serverId} />;
}

/**
 * Who has access to one server and its tools, and what stops it: the
 * grants with grant and revoke, the template's recommended permissions,
 * observe mode with what enforcement would have blocked, and the kill
 * switch of the server and of each tool.
 */
export function ServerAccessPage({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.access}
      anyPermission={serverAccessPermissions}
      textKey="access"
      title={<ServerTitle serverId={serverId} />}
      description={i18n.t(`${SERVER}.description`)}
      breadcrumb={<AccessBreadcrumb current={<ServerTitle serverId={serverId} />} />}
      actions={<ServerActions serverId={serverId} />}
    >
      <ServerAccess serverId={serverId} />
    </ConsolePage>
  );
}

function ServerTitle({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const server = useServer(serverId);
  return <>{server.data?.name ?? i18n.t(`${SERVER}.title`)}</>;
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
      {granted.has(permissions.manageServers) || granted.has(permissions.approveServers) ? (
        <Button asChild variant="secondary">
          <RouterLink to={path(consoleAreas.servers, serverId)}>{i18n.t(`${SERVER}.openServer`)}</RouterLink>
        </Button>
      ) : null}{" "}
      {server.data.status === "approved" || serverStop !== undefined ? (
        <StopButton target={{ scope: "server", serverId, name: server.data.name }} inEffect={serverStop} />
      ) : null}
    </>
  );
}

function ServerAccess({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const server = useServer(serverId);
  if (server.data === undefined) {
    if (server.isError) return <ServerMissing error={server.error} />;
    return <Spinner label={i18n.t(`${SERVER}.loading`)} />;
  }
  return <ServerAccessDetail server={server.data} />;
}

function ServerAccessDetail({ server }: { readonly server: VersionedServer }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const tools = useAllServerTools(server.id);
  const inEffect = useKillSwitchesInEffect({ server: [server.id] });
  const serverStop = inEffect.data?.find((killSwitch) => killSwitch.scope === "server");
  return (
    <>
      <p>
        <ServerStatus status={server.status} />
      </p>
      {serverStop === undefined ? null : (
        <Alert tone="danger" title={i18n.t(`${SERVER}.stoppedTitle`)}>
          {i18n.t("pages.access.decision.stoppedServer", { reason: serverStop.reason })}
        </Alert>
      )}
      {server.observed ? (
        <Alert tone="warning" title={i18n.t(`${SERVER}.observedTitle`)}>
          {i18n.t(`${SERVER}.observedDescription`)}
        </Alert>
      ) : null}
      {granted.has(permissions.manageServers) ? <Grants server={server} tools={tools.data ?? []} /> : null}
      <RecommendedPermissionsSection server={server} />
      <PageSection
        title={i18n.t(`${SERVER}.observeTitle`)}
        description={i18n.t(`${SERVER}.observeDescription`)}
      >
        <ObserveModeSwitch server={server} />
      </PageSection>
      <WouldBeDenialsSection serverId={server.id} />
      <ToolsSection tools={tools} killSwitches={inEffect.data} />
    </>
  );
}

function Grants({ server, tools }: { readonly server: Server; readonly tools: readonly Tool[] }) {
  const i18n = useI18n();
  const grants = useAllPermissions({ server: [server.id] });
  return (
    <PageSection
      title={i18n.t(`${SERVER}.grantsTitle`)}
      description={i18n.t(`${SERVER}.grantsDescription`)}
      actions={server.status === "approved" ? <GrantDialog server={server} tools={tools} /> : undefined}
    >
      {grants.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${SERVER}.grantsFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void grants.refetch()}>
              {i18n.t("pages.access.retry")}
            </Button>
          }
        >
          {i18n.t("pages.access.loadFailedDescription")}
        </Alert>
      ) : (
        <GrantsTable
          grants={grants.data ?? []}
          caption={i18n.t(`${SERVER}.grantsTitle`)}
          tools={tools}
          isLoading={grants.isPending}
          empty={i18n.t(`${SERVER}.noGrants`)}
        />
      )}
    </PageSection>
  );
}

/** A tool of the server with the kill switch that stops it, if any. */
interface ToolRow {
  readonly tool: Tool;
  readonly stop: KillSwitch | undefined;
}

function ToolsSection({
  tools,
  killSwitches,
}: {
  readonly tools: ReturnType<typeof useAllServerTools>;
  readonly killSwitches: readonly KillSwitch[] | undefined;
}) {
  const i18n = useI18n();
  const rows = (tools.data ?? []).map((tool) => ({
    tool,
    stop: killSwitches?.find((killSwitch) => killSwitch.toolId === tool.id),
  }));
  return (
    <PageSection title={i18n.t(`${SERVER}.toolsTitle`)} description={i18n.t(`${SERVER}.toolsDescription`)}>
      {tools.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t("pages.servers.tools.loadFailedTitle")}
          actions={
            <Button variant="secondary" onClick={() => void tools.refetch()}>
              {i18n.t("pages.access.retry")}
            </Button>
          }
        >
          {i18n.t("pages.access.loadFailedDescription")}
        </Alert>
      ) : (
        <DataTable
          columns={toolColumns(i18n)}
          rows={rows}
          getRowId={(row) => row.tool.id}
          caption={i18n.t(`${SERVER}.toolsTitle`)}
          isLoading={tools.isPending}
          emptyState={<Text tone="muted">{i18n.t(`${SERVER}.noTools`)}</Text>}
        />
      )}
    </PageSection>
  );
}

function toolColumns(i18n: ConsoleI18n): IDataTableColumn<ToolRow>[] {
  return [
    {
      id: "name",
      header: i18n.t(`${SERVER}.columnTool`),
      cell: (row) => <Code>{row.tool.exposedName}</Code>,
    },
    {
      id: "status",
      header: i18n.t(`${SERVER}.columnStatus`),
      cell: (row) =>
        row.stop !== undefined ? (
          <StatusIndicator tone="danger">
            {i18n.t("pages.access.decision.stoppedTool", { reason: row.stop.reason })}
          </StatusIndicator>
        ) : (
          <StatusIndicator tone={row.tool.status === "approved" ? "success" : "warning"}>
            {i18n.t(`pages.servers.tools.status.${row.tool.status}`)}
          </StatusIndicator>
        ),
    },
    {
      id: "actions",
      header: i18n.t(`${SERVER}.columnActions`),
      cell: (row) =>
        row.tool.status === "approved" || row.stop !== undefined ? (
          <StopButton
            target={{ scope: "tool", toolId: row.tool.id, name: row.tool.exposedName }}
            inEffect={row.stop}
          />
        ) : null,
    },
  ];
}

function ServerMissing({ error }: { readonly error: unknown }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <RouterLink to={path(consoleAreas.access)}>{i18n.t("pages.access.back")}</RouterLink>
    </Button>
  );
  if (isFundusError(error) && (error.status === 404 || error.code === "bad_request")) {
    return (
      <EmptyState
        icon={<NavigationIcon name="server" />}
        title={i18n.t("pages.servers.detail.notFoundTitle")}
        description={i18n.t("pages.servers.detail.notFoundDescription")}
        actions={back}
      />
    );
  }
  return (
    <Alert tone="danger" role="alert" title={i18n.t("pages.servers.detail.loadFailedTitle")} actions={back}>
      {i18n.t("pages.access.loadFailedDescription")}
    </Alert>
  );
}
