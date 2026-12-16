import { isFundusError } from "../../../services/isFundusError.ts";
import type { Connection } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useConnections, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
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
  DataTable,
  type IDataTableColumn,
  EmptyState,
  NavigationIcon,
  PageSection,
  StatusIndicator,
  Text,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConnectAccount } from "../../../hooks/useConnectAccount.ts";
import { type ConsoleI18n, useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.connections`. */
const TEXTS = "pages.connections";

/** A server id as the gateway writes it; anything else in the query is ignored. */
const SERVER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

/** Callback outcomes with their own explanation; any other code is shown as it is. */
const KNOWN_ERRORS = new Set([
  "oauth_authorization_denied",
  "oauth_state_invalid",
  "connection_needs_user",
  "connections_unavailable",
]);

/** What the query of the page says: a server to connect to, or the outcome of a callback. */
export interface ConnectionsPageProps {
  /** `server`: the server a refused MCP call or a failed callback names. */
  readonly serverId?: string;
  /** `connected`: the server the gateway just connected the person's account to. */
  readonly connectedServerId?: string;
  /** `error`: why the last connection did not complete. */
  readonly error?: string;
}

/** A query value as text, when it is one. */
function textOf(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** `/mcp-gateway/connections`: the query the gateway links and returns to. */
export function ConnectionsRouteComponent() {
  const search: Record<string, unknown> = useSearch({ strict: false });
  const serverId = textOf(search["server"]);
  const connectedServerId = textOf(search["connected"]);
  const error = textOf(search["error"]);
  return (
    <ConnectionsPage
      {...(serverId !== undefined && SERVER_ID.test(serverId) ? { serverId } : {})}
      {...(connectedServerId !== undefined && SERVER_ID.test(connectedServerId) ? { connectedServerId } : {})}
      {...(error !== undefined && /^[a-z_]{1,64}$/u.test(error) ? { error } : {})}
    />
  );
}

/**
 * The person's own connections to target systems: the outcome of the last
 * connection, connecting the account for the server a refused MCP call
 * named (the gateway's `-31004` link), and the list of connections, each
 * revocable and a broken one connectable again.
 */
export function ConnectionsPage({ serverId, connectedServerId, error }: ConnectionsPageProps) {
  const i18n = useI18n();
  return (
    <ConsolePage area={consoleAreas.connections} textKey="connections">
      {connectedServerId !== undefined ? (
        <Alert tone="success" title={i18n.t(`${TEXTS}.connectedTitle`)}>
          {i18n.t(`${TEXTS}.connectedDescription`)}
        </Alert>
      ) : null}
      {error !== undefined ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${TEXTS}.failedTitle`)}>
          {KNOWN_ERRORS.has(error)
            ? i18n.t(`${TEXTS}.errors.${error}`)
            : i18n.t(`${TEXTS}.errors.other`, { code: error })}
        </Alert>
      ) : null}
      {serverId !== undefined ? <ConnectAccount serverId={serverId} /> : null}
      <ConnectionList />
    </ConsolePage>
  );
}

/** Connecting the person's account for the server a refused call or a failed callback named. */
function ConnectAccount({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const authorize = useConnectAccount(serverId);
  return (
    <PageSection title={i18n.t(`${TEXTS}.connectTitle`)}>
      <Text>{i18n.t(`${TEXTS}.connectDescription`)}</Text>
      {authorize.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${TEXTS}.connectFailedTitle`)}>
          {isFundusError(authorize.error) && authorize.error.status === 404
            ? i18n.t(`${TEXTS}.connectNotFound`)
            : i18n.t(`${TEXTS}.connectFailed`)}
        </Alert>
      ) : null}
      <Button
        isLoading={authorize.isPending}
        disabled={authorize.busy && !authorize.isPending}
        onClick={authorize.connect}
      >
        {i18n.t(`${TEXTS}.connect`)}
      </Button>
    </PageSection>
  );
}

/** The person's connections, newest first, a page at a time. */
function ConnectionList() {
  const i18n = useI18n();
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const connections = useConnections(after === undefined ? {} : { after });
  const page = connections.data;
  if (page !== undefined && page.items.length === 0 && after === undefined) {
    return (
      <EmptyState
        icon={<NavigationIcon name="plug" />}
        title={i18n.t(`${TEXTS}.emptyTitle`)}
        description={i18n.t(`${TEXTS}.emptyDescription`)}
      />
    );
  }
  if (connections.isError) {
    return (
      <Alert
        tone="danger"
        role="alert"
        title={i18n.t(`${TEXTS}.loadFailedTitle`)}
        actions={
          <Button variant="secondary" onClick={() => void connections.refetch()}>
            {i18n.t(`${TEXTS}.retry`)}
          </Button>
        }
      >
        {i18n.t(`${TEXTS}.loadFailedDescription`)}
      </Alert>
    );
  }
  return (
    <>
      <DataTable
        columns={listColumns(i18n)}
        rows={page?.items ?? []}
        getRowId={(row) => row.id}
        caption={i18n.t(`${TEXTS}.title`)}
        isLoading={connections.isPending}
      />
      {cursors.length === 1 && page?.after === undefined ? null : (
        <nav aria-label={i18n.t(`${TEXTS}.pages`)}>
          <Button
            variant="secondary"
            disabled={cursors.length === 1}
            onClick={() => setCursors((current) => current.slice(0, -1))}
          >
            {i18n.t(`${TEXTS}.previousPage`)}
          </Button>{" "}
          <Button
            variant="secondary"
            disabled={page?.after === undefined}
            onClick={() => setCursors((current) => [...current, page?.after])}
          >
            {i18n.t(`${TEXTS}.nextPage`)}
          </Button>
        </nav>
      )}
    </>
  );
}

/** The columns of the list: server, status, connected, last used, actions. */
function listColumns(i18n: ConsoleI18n): IDataTableColumn<Connection>[] {
  return [
    { id: "server", header: i18n.t(`${TEXTS}.columnServer`), cell: (row) => row.serverName },
    {
      id: "status",
      header: i18n.t(`${TEXTS}.columnStatus`),
      cell: (row) => (
        <StatusIndicator tone={row.status === "active" ? "success" : "danger"}>
          {i18n.t(`${TEXTS}.status.${row.status}`)}
        </StatusIndicator>
      ),
    },
    {
      id: "connectedAt",
      header: i18n.t(`${TEXTS}.columnConnected`),
      cell: (row) => <time dateTime={row.connectedAt}>{i18n.formatRelativeTime(row.connectedAt)}</time>,
    },
    {
      id: "lastUsedAt",
      header: i18n.t(`${TEXTS}.columnLastUsed`),
      cell: (row) =>
        row.lastUsedAt === null ? (
          <Text tone="muted">{i18n.t(`${TEXTS}.neverUsed`)}</Text>
        ) : (
          <time dateTime={row.lastUsedAt}>{i18n.formatRelativeTime(row.lastUsedAt)}</time>
        ),
    },
    {
      id: "actions",
      header: i18n.t(`${TEXTS}.columnActions`),
      cell: (row) => (
        <>
          {row.status === "broken" ? <ConnectAgain serverId={row.serverId} /> : null}{" "}
          <RevokeConnection connection={row} />
        </>
      ),
    },
  ];
}

/** Connects a broken connection's account again. */
function ConnectAgain({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const authorize = useConnectAccount(serverId);
  return (
    <Button
      variant="secondary"
      isLoading={authorize.isPending}
      disabled={authorize.busy && !authorize.isPending}
      onClick={authorize.connect}
    >
      {i18n.t(authorize.isError ? `${TEXTS}.connectAgainFailed` : `${TEXTS}.connectAgain`)}
    </Button>
  );
}

/**
 * Revokes a connection after a confirmation that names its server; the
 * dialog stays open while the request runs and says when it failed.
 */
function RevokeConnection({ connection }: { readonly connection: Connection }) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const revoke = useMutation({
    mutationFn: async () => {
      // The revocation names the version it confirms; a connection renewed meanwhile is read again.
      const current = await client.connections.get(connection.id);
      await client.connections.delete(connection.id, { ifMatch: current.etag });
    },
    onSuccess: async () => {
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "connections", "page") });
      notifications.toast({
        title: i18n.t(`${TEXTS}.revoked`, { name: connection.serverName }),
        tone: "success",
      });
    },
  });
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        // While the request runs the dialog stays as it is.
        if (revoke.isPending) return;
        revoke.reset();
        setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="danger">{i18n.t(`${TEXTS}.revoke`)}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {i18n.t(`${TEXTS}.revokeTitle`, { name: connection.serverName })}
          </AlertDialogTitle>
          <AlertDialogDescription>{i18n.t(`${TEXTS}.revokeDescription`)}</AlertDialogDescription>
        </AlertDialogHeader>
        {revoke.isError ? (
          <Alert tone="danger" role="alert" title={i18n.t(`${TEXTS}.revokeFailedTitle`)}>
            {i18n.t(`${TEXTS}.revokeFailed`)}
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={revoke.isPending}>{i18n.t(`${TEXTS}.revokeCancel`)}</AlertDialogCancel>
          <Button variant="danger" isLoading={revoke.isPending} onClick={() => revoke.mutate()}>
            {i18n.t(`${TEXTS}.revokeConfirm`)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
