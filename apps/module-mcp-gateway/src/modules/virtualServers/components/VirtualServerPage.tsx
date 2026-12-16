import { isFundusError } from "../../../services/isFundusError.ts";
import type { VersionedVirtualServer, VirtualServer } from "@fundusstack/mcp-gateway-sdk";
import {
  mcpGatewayQueryKey,
  useMcpGatewayClient,
  useVirtualServer,
} from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Code,
  CopyButton,
  DataTable,
  type IDataTableColumn,
  DescriptionList,
  Field,
  Input,
  PageSection,
  Spinner,
  StatusIndicator,
  Text,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link as RouterLink, useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllPermissions } from "../../../hooks/accessData.ts";
import { GrantsTable } from "../../../components/GrantsTable.tsx";
import { unavailabilityOf } from "../services/toolAvailability.ts";
import { useAllServers, useSelectableTools } from "../../../hooks/useServerDirectory.ts";
import { VirtualServerMissing } from "./VirtualServerMissing.tsx";
import { mcpUrlOf } from "../services/virtualServerRules.ts";
import { VirtualServersBreadcrumb } from "./VirtualServersBreadcrumb.tsx";
import { type ConsoleI18n, useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/** `/mcp-gateway/virtual-servers/$virtualServerId`. */
export function VirtualServerRouteComponent() {
  const { virtualServerId = "" } = useParams({ strict: false });
  return <VirtualServerPage virtualServerId={virtualServerId} />;
}

/**
 * One virtual server: the MCP URL clients connect to, its tools with the
 * status of their servers (a tool of a blocked server is unavailable), where
 * its permissions are managed, and edit and delete.
 */
export function VirtualServerPage({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.virtualServers}
      textKey="virtualServers"
      title={<VirtualServerTitle virtualServerId={virtualServerId} />}
      description={i18n.t(`${DETAIL}.description`)}
      breadcrumb={
        <VirtualServersBreadcrumb current={<VirtualServerTitle virtualServerId={virtualServerId} />} />
      }
      actions={<VirtualServerActions virtualServerId={virtualServerId} />}
    >
      <VirtualServerDetail virtualServerId={virtualServerId} />
    </ConsolePage>
  );
}

/** The name, once it is read. */
function VirtualServerTitle({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useVirtualServer(virtualServerId);
  return <>{virtualServer.data?.name ?? i18n.t(`${DETAIL}.title`)}</>;
}

function VirtualServerActions({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const virtualServer = useVirtualServer(virtualServerId);
  if (virtualServer.data === undefined) return null;
  return (
    <>
      <Button asChild variant="secondary">
        <RouterLink to={path(consoleAreas.virtualServers, virtualServerId, "edit")}>
          {i18n.t(`${DETAIL}.edit`)}
        </RouterLink>
      </Button>{" "}
      <DeleteVirtualServer virtualServer={virtualServer.data} />
    </>
  );
}

function VirtualServerDetail({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useVirtualServer(virtualServerId);
  // A failed refetch keeps showing what was read; only a first read that fails replaces it.
  if (virtualServer.data === undefined) {
    if (virtualServer.isError) return <VirtualServerMissing error={virtualServer.error} />;
    return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  }
  return (
    <>
      <ConnectSection virtualServer={virtualServer.data} />
      <ToolsSection virtualServer={virtualServer.data} />
      <PermissionsSection virtualServer={virtualServer.data} />
      <PropertiesSection virtualServer={virtualServer.data} />
    </>
  );
}

function ConnectSection({ virtualServer }: { readonly virtualServer: VirtualServer }) {
  const i18n = useI18n();
  const url = mcpUrlOf(window.location.origin, virtualServer.slug);
  return (
    <PageSection
      title={i18n.t(`${DETAIL}.connectTitle`)}
      description={i18n.t(`${DETAIL}.connectDescription`)}
    >
      <Field label={i18n.t(`${DETAIL}.mcpUrl`)}>
        <Input
          readOnly
          value={url}
          spellCheck={false}
          onFocus={(event) => event.target.select()}
          trailing={
            <CopyButton
              value={url}
              label={i18n.t(`${DETAIL}.copyUrl`)}
              copiedLabel={i18n.t(`${DETAIL}.copied`)}
              failedLabel={i18n.t(`${DETAIL}.copyFailed`)}
            />
          }
        />
      </Field>
    </PageSection>
  );
}

/** A tool of the virtual server as the table shows it. */
interface ToolRow {
  readonly tool: VirtualServer["tools"][number];
  readonly serverName: string;
  /** Why clients do not see it; `undefined` when it is available. */
  readonly unavailable: string | undefined;
  /** Whether it could not be checked that the tool is served. */
  readonly unknown: boolean;
}

function ToolsSection({ virtualServer }: { readonly virtualServer: VirtualServer }) {
  const i18n = useI18n();
  const servers = useAllServers();
  // The definitions' approval: a tool whose definition is not approved is not served either.
  const selectable = useSelectableTools(servers.data ?? []);
  const toolStatus = new Map(
    selectable.servers.flatMap(({ tools }) => tools.map((tool) => [tool.id, tool.status] as const)),
  );
  const rows: ToolRow[] = virtualServer.tools.map((tool) => ({
    tool,
    serverName: servers.data?.find((server) => server.id === tool.serverId)?.name ?? "",
    unavailable: unavailabilityOf(tool, servers.data ?? [], i18n, toolStatus.get(tool.toolId)),
    // "Available" only once the definition's approval is confirmed too.
    unknown: tool.available && !toolStatus.has(tool.toolId),
  }));
  const unavailableCount = rows.filter((row) => row.unavailable !== undefined).length;
  const failed = servers.isError || selectable.isError;
  const columns = toolColumns(i18n);
  return (
    <PageSection
      title={i18n.t(`${DETAIL}.toolsTitle`)}
      description={i18n.t("pages.virtualServers.toolCount", { count: virtualServer.tools.length })}
    >
      {failed ? (
        <Alert
          tone="warning"
          role="alert"
          title={i18n.t(`${DETAIL}.statusUnknownTitle`)}
          actions={
            <Button
              variant="secondary"
              onClick={() => {
                void servers.refetch();
                selectable.refetch();
              }}
            >
              {i18n.t("pages.virtualServers.retry")}
            </Button>
          }
        >
          {i18n.t(`${DETAIL}.statusUnknownDescription`)}
        </Alert>
      ) : null}
      {unavailableCount === 0 ? null : (
        <Alert tone="warning" title={i18n.t(`${DETAIL}.unavailableTitle`, { count: unavailableCount })}>
          {i18n.t(`${DETAIL}.unavailableDescription`)}
        </Alert>
      )}
      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(row) => row.tool.toolId}
        caption={i18n.t(`${DETAIL}.toolsCaption`)}
        isLoading={servers.isPending || selectable.isPending}
        emptyState={<Text tone="muted">{i18n.t(`${DETAIL}.noTools`)}</Text>}
      />
    </PageSection>
  );
}

/**
 * Who has access to the virtual server's tools: the grants on its tools and
 * on their servers' tools, each leading to its server's access, where they
 * are granted and revoked.
 */
function PermissionsSection({ virtualServer }: { readonly virtualServer: VirtualServer }) {
  const i18n = useI18n();
  return (
    <PageSection
      title={i18n.t(`${DETAIL}.permissionsTitle`)}
      description={i18n.t(`${DETAIL}.permissionsDescription`)}
    >
      {virtualServer.tools.length === 0 ? null : <ToolGrants virtualServer={virtualServer} />}
    </PageSection>
  );
}

/** The grants on the virtual server's tools and on their servers' tools. */
function ToolGrants({ virtualServer }: { readonly virtualServer: VirtualServer }) {
  const i18n = useI18n();
  const serverIds = [...new Set(virtualServer.tools.map((tool) => tool.serverId))];
  const toolIds = new Set(virtualServer.tools.map((tool) => tool.toolId));
  const servers = useAllServers();
  const grants = useAllPermissions({ server: serverIds });
  const relevant = (grants.data ?? []).filter((grant) =>
    grant.toolId === null ? grant.access === "tools" : toolIds.has(grant.toolId),
  );
  return grants.isError ? (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.t("pages.access.server.grantsFailedTitle")}
      actions={
        <Button variant="secondary" onClick={() => void grants.refetch()}>
          {i18n.t("pages.virtualServers.retry")}
        </Button>
      }
    >
      {i18n.t("pages.access.loadFailedDescription")}
    </Alert>
  ) : (
    <GrantsTable
      grants={relevant}
      caption={i18n.t(`${DETAIL}.permissionsCaption`)}
      tools={virtualServer.tools.map((tool) => ({ id: tool.toolId, exposedName: tool.exposedName }))}
      servers={servers.data ?? []}
      isLoading={grants.isPending}
      empty={i18n.t(`${DETAIL}.noPermissions`)}
    />
  );
}

function PropertiesSection({ virtualServer }: { readonly virtualServer: VirtualServer }) {
  const i18n = useI18n();
  const dateTime = { dateStyle: "medium", timeStyle: "short" } as const;
  return (
    <PageSection title={i18n.t(`${DETAIL}.propertiesTitle`)}>
      <DescriptionList
        items={[
          { key: "slug", term: i18n.t(`${DETAIL}.slug`), details: <Code>{virtualServer.slug}</Code> },
          {
            key: "description",
            term: i18n.t(`${DETAIL}.descriptionTerm`),
            details:
              virtualServer.description === ""
                ? i18n.t(`${DETAIL}.noDescription`)
                : virtualServer.description,
          },
          {
            key: "createdAt",
            term: i18n.t(`${DETAIL}.createdAt`),
            details: i18n.formatDate(virtualServer.createdAt, dateTime),
          },
          {
            key: "updatedAt",
            term: i18n.t(`${DETAIL}.updatedAt`),
            details: i18n.formatDate(virtualServer.updatedAt, dateTime),
          },
        ]}
      />
    </PageSection>
  );
}

/**
 * Deletes the virtual server after a confirmation that names it and its
 * URL, with the `ETag` it was read with; the dialog stays open while the
 * request runs and says when it failed.
 */
function DeleteVirtualServer({ virtualServer: current }: { readonly virtualServer: VersionedVirtualServer }) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  // The version the dialog was opened for: a refetch while it is open must not change what is deleted.
  const [confirming, setConfirming] = useState<VersionedVirtualServer | undefined>(undefined);
  const virtualServer = confirming ?? current;
  const remove = useMutation({
    mutationFn: (target: VersionedVirtualServer) =>
      client.virtualServers.delete(target.id, { ifMatch: target.etag }),
    onSuccess: async (_, target) => {
      setConfirming(undefined);
      queryClient.removeQueries({
        queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "get", target.id),
      });
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "page") });
      notifications.toast({
        title: i18n.t(`${DETAIL}.deleted`, { name: target.name }),
        tone: "success",
      });
      await navigate({ to: path(consoleAreas.virtualServers) });
    },
  });
  return (
    <AlertDialog
      open={confirming !== undefined}
      onOpenChange={(next) => {
        // While the request runs the dialog stays as it is.
        if (remove.isPending) return;
        remove.reset();
        setConfirming(next ? current : undefined);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="danger">{i18n.t(`${DETAIL}.delete`)}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{i18n.t(`${DETAIL}.deleteTitle`, { name: virtualServer.name })}</AlertDialogTitle>
          <AlertDialogDescription>
            {i18n.t(`${DETAIL}.deleteDescription`, {
              url: mcpUrlOf(window.location.origin, virtualServer.slug),
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {remove.isError ? (
          <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.deleteFailedTitle`)}>
            {i18n.t(
              isFundusError(remove.error) && remove.error.status === 412
                ? "pages.virtualServers.form.errorChanged"
                : "pages.virtualServers.form.errorUnknown",
            )}
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>
            {i18n.t(`${DETAIL}.deleteCancel`)}
          </AlertDialogCancel>
          <Button variant="danger" isLoading={remove.isPending} onClick={() => remove.mutate(virtualServer)}>
            {i18n.t(`${DETAIL}.deleteConfirm`)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The columns of the tools table: names, server and whether clients see the tool. */
function toolColumns(i18n: ConsoleI18n): IDataTableColumn<ToolRow>[] {
  return [
    {
      id: "exposedName",
      header: i18n.t(`${DETAIL}.columnExposedName`),
      cell: (row) => <Code>{row.tool.exposedName}</Code>,
    },
    { id: "name", header: i18n.t(`${DETAIL}.columnTool`), cell: (row) => row.tool.name },
    { id: "server", header: i18n.t(`${DETAIL}.columnServer`), cell: (row) => row.serverName },
    {
      id: "status",
      header: i18n.t(`${DETAIL}.columnStatus`),
      cell: (row) =>
        row.unavailable !== undefined ? (
          <StatusIndicator tone="danger">{row.unavailable}</StatusIndicator>
        ) : row.unknown ? (
          <StatusIndicator tone="warning">{i18n.t("pages.virtualServers.status.unknown")}</StatusIndicator>
        ) : (
          <StatusIndicator tone="success">{i18n.t("pages.virtualServers.status.available")}</StatusIndicator>
        ),
    },
  ];
}
