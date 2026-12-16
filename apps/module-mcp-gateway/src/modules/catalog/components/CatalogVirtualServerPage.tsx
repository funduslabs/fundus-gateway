import { isFundusError } from "../../../services/isFundusError.ts";
import type { CatalogVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { useCatalogVirtualServer } from "@fundusstack/mcp-gateway-sdk/react";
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
  type IStatusIndicatorProps,
  Text,
} from "@fundusstack/ui";
import { Link, useParams } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConnectAccount } from "../../../hooks/useConnectAccount.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { CatalogBreadcrumb } from "./CatalogBreadcrumb.tsx";
import {
  type CatalogTool,
  type CatalogToolState,
  catalogDescriptionOf,
  catalogToolStateOf,
  catalogToolsInOrder,
  serversToConnectOf,
} from "../services/catalogTools.ts";
import { ClientSetupSection } from "./ClientSetupSection.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.catalog.detail`. */
const DETAIL = "pages.catalog.detail";

/** The tone of each state of a tool. */
const TONES: Record<CatalogToolState, NonNullable<IStatusIndicatorProps["tone"]>> = {
  ready: "success",
  connect: "warning",
  permission_missing: "neutral",
  awaiting_approval: "warning",
  stopped: "danger",
  unavailable: "danger",
  server_unavailable: "danger",
};

/** `/mcp-gateway/catalog/$virtualServerId`. */
export function CatalogVirtualServerRouteComponent() {
  const { virtualServerId = "" } = useParams({ strict: false });
  return <CatalogVirtualServerPage virtualServerId={virtualServerId} />;
}

/**
 * One virtual server of the catalog, for the person using it: connecting
 * their own accounts where its tools need them, setting up their MCP
 * client, and its tools with whether they can use each and, if not, what to
 * do about it.
 */
export function CatalogVirtualServerPage({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.catalog}
      textKey="catalog"
      title={<VirtualServerTitle virtualServerId={virtualServerId} />}
      description={i18n.t(`${DETAIL}.description`)}
      breadcrumb={<CatalogBreadcrumb current={<VirtualServerTitle virtualServerId={virtualServerId} />} />}
    >
      <VirtualServerDetail virtualServerId={virtualServerId} />
    </ConsolePage>
  );
}

/** The name, once it is read. */
function VirtualServerTitle({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useCatalogVirtualServer(virtualServerId);
  return <>{virtualServer.data?.name ?? i18n.t(`${DETAIL}.title`)}</>;
}

function VirtualServerDetail({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useCatalogVirtualServer(virtualServerId);
  if (virtualServer.isPending) return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  if (virtualServer.isError) {
    return <VirtualServerMissing error={virtualServer.error} retry={() => void virtualServer.refetch()} />;
  }
  return (
    <>
      {virtualServer.data.description === "" ? null : <Text>{virtualServer.data.description}</Text>}
      <ConnectAccounts virtualServer={virtualServer.data} />
      <ClientSetupSection virtualServerId={virtualServerId} mcpUrl={virtualServer.data.mcpUrl} />
      <PageSection title={i18n.t(`${DETAIL}.toolsTitle`)} description={i18n.t(`${DETAIL}.toolsDescription`)}>
        <DataTable
          columns={toolColumns(i18n)}
          rows={catalogToolsInOrder(virtualServer.data.tools)}
          getRowId={(row) => row.toolId}
          caption={i18n.t(`${DETAIL}.toolsTitle`)}
        />
      </PageSection>
    </>
  );
}

/** The step before the first call: one per server whose tools need the person's own account. */
function ConnectAccounts({ virtualServer }: { readonly virtualServer: CatalogVirtualServer }) {
  const i18n = useI18n();
  const servers = serversToConnectOf(virtualServer);
  if (servers.length === 0) return null;
  return (
    <PageSection
      title={i18n.t(`${DETAIL}.connectTitle`)}
      description={i18n.t(`${DETAIL}.connectDescription`)}
    >
      {servers.map((server) => (
        <ConnectAccount key={server.serverId} {...server} />
      ))}
    </PageSection>
  );
}

/** Connecting the person's account at one server's target system. */
function ConnectAccount({
  serverId,
  serverName,
}: {
  readonly serverId: string;
  readonly serverName: string;
}) {
  const i18n = useI18n();
  const connect = useConnectAccount(serverId);
  return (
    <div>
      <Text>{i18n.t(`${DETAIL}.connectServer`, { name: serverName })}</Text>
      {connect.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.connectFailedTitle`)}>
          {i18n.t(connectFailureOf(connect.error))}
        </Alert>
      ) : null}
      <Button
        isLoading={connect.isPending}
        disabled={connect.busy && !connect.isPending}
        onClick={connect.connect}
      >
        {i18n.t(`${DETAIL}.connect`, { name: serverName })}
      </Button>
    </div>
  );
}

/** The text of a refused connection attempt, naming the next step. */
function connectFailureOf(error: unknown): string {
  if (!isFundusError(error)) return `${DETAIL}.connectFailed`;
  if (error.status === 404) return `${DETAIL}.connectNotFound`;
  if (error.code === "connection_not_required") return `${DETAIL}.connectNotRequired`;
  if (error.code === "connections_unavailable") return `${DETAIL}.connectUnavailable`;
  return `${DETAIL}.connectFailed`;
}

/** The columns of the tools: tool, description, server, whether the person can use it. */
function toolColumns(i18n: ConsoleI18n): IDataTableColumn<CatalogTool>[] {
  return [
    {
      id: "tool",
      header: i18n.t(`${DETAIL}.columnTool`),
      cell: (row) => (
        <>
          {row.title ?? row.name} <Code>{row.exposedName}</Code>
        </>
      ),
    },
    {
      id: "description",
      header: i18n.t(`${DETAIL}.columnDescription`),
      cell: (row) => catalogDescriptionOf(row, i18n.language),
    },
    { id: "server", header: i18n.t(`${DETAIL}.columnServer`), cell: (row) => row.serverName },
    {
      id: "state",
      header: i18n.t(`${DETAIL}.columnState`),
      cell: (row) => {
        const state = catalogToolStateOf(row);
        return (
          <>
            <StatusIndicator tone={TONES[state]}>{i18n.t(`${DETAIL}.state.${state}`)}</StatusIndicator>
            {state === "ready" ? null : (
              <Text tone="muted">{i18n.t(`${DETAIL}.nextStep.${state}`, { name: row.serverName })}</Text>
            )}
          </>
        );
      },
    },
  ];
}

/**
 * Shown when a virtual server of the catalog cannot be read: missing, or
 * offering the person nothing (the gateway answers both `404`), or the
 * gateway failed.
 */
function VirtualServerMissing({ error, retry }: { readonly error: unknown; readonly retry: () => void }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <Link to={path(consoleAreas.catalog)}>{i18n.t(`${DETAIL}.back`)}</Link>
    </Button>
  );
  if (isFundusError(error) && (error.status === 404 || error.code === "bad_request")) {
    return (
      <EmptyState
        icon={<NavigationIcon name="book-open" />}
        title={i18n.t(`${DETAIL}.notFoundTitle`)}
        description={i18n.t(`${DETAIL}.notFoundDescription`)}
        actions={back}
      />
    );
  }
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.t(`${DETAIL}.loadFailedTitle`)}
      actions={
        <>
          <Button variant="secondary" onClick={retry}>
            {i18n.t("pages.catalog.retry")}
          </Button>
          {back}
        </>
      }
    >
      {i18n.t("pages.catalog.loadFailedDescription")}
    </Alert>
  );
}
