import type { IConnection } from "@fundusstack/gateway-sdk";
import { useConnections } from "@fundusstack/gateway-sdk/react";
import {
  Alert,
  Button,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  NavigationIcon,
  StatusIndicator,
  Text,
} from "@fundusstack/module-sdk/components";
import { type ReactElement, type Dispatch, type SetStateAction, useState } from "react";
import { FeatureOffNotice } from "../../../components/FeatureOffNotice.tsx";
import { useConnectAccount } from "../../../hooks/useConnectAccount.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useIsFeatureOff } from "../../../hooks/useIsFeatureOff.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IConnectionListProps } from "../interfaces/IConnectionListProps.ts";
import type { ICursors } from "../interfaces/ICursors.ts";
import { RevokeConnection } from "./RevokeConnection.tsx";

/** Texts of `pages.connections`. */
const TEXTS = "pages.connections";

/**
 * The person's connections, newest first, a page at a time.
 * @param props Whether the page explains already why no account is connected.
 * @returns The list, or that there is none, or why it could not be read.
 */
export function ConnectionList({ isOffExplained }: IConnectionListProps): ReactElement {
  const i18n = useI18n();
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<ICursors>([undefined]);
  const after = cursors.at(-1);
  const connections = useConnections(after === undefined ? {} : { after });
  const page = connections.data;
  if (page !== undefined && page.items.length === 0 && after === undefined) {
    return (
      <EmptyState
        icon={<NavigationIcon name="plug" />}
        title={i18n.fixed(`${TEXTS}.emptyTitle`)}
        description={i18n.fixed(`${TEXTS}.emptyDescription`)}
      />
    );
  }
  const rows = page?.items ?? [];
  if (connections.isError) return <ConnectionsLoadFailed onRetry={() => void connections.refetch()} />;
  return (
    <>
      {isOffExplained ? null : <ConnectAgainOff connections={rows} />}
      <DataTable
        columns={listColumns(i18n)}
        rows={rows}
        getRowId={(row) => row.id}
        caption={i18n.t(`${TEXTS}.title`)}
        isLoading={connections.isPending}
      />
      <ConnectionPages cursors={cursors} setCursors={setCursors} next={page?.after} />
    </>
  );
}

/** "Previous" and "next", where there is more than one page. */
function ConnectionPages({
  cursors,
  setCursors,
  next,
}: {
  readonly cursors: ICursors;
  readonly setCursors: Dispatch<SetStateAction<ICursors>>;
  readonly next: string | undefined;
}) {
  const i18n = useI18n();
  if (cursors.length === 1 && next === undefined) return null;
  return (
    <nav aria-label={i18n.t(`${TEXTS}.pages`)}>
      <Button
        variant="secondary"
        disabled={cursors.length === 1}
        onClick={() => setCursors((current) => current.slice(0, -1))}
      >
        {i18n.fixed(`${TEXTS}.previousPage`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={next === undefined}
        onClick={() => setCursors((current) => [...current, next])}
      >
        {i18n.fixed(`${TEXTS}.nextPage`)}
      </Button>
    </nav>
  );
}

/** Says that the connections could not be read, with a button that reads them again. */
function ConnectionsLoadFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${TEXTS}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed(`${TEXTS}.retry`)}
        </Button>
      }
    >
      {i18n.fixed(`${TEXTS}.loadFailedDescription`)}
    </Alert>
  );
}

/** The columns of the list: server, status, connected, last used, actions. */
function listColumns(i18n: IConsoleI18n): IDataTableColumn<IConnection>[] {
  return [
    { id: "server", header: i18n.fixed(`${TEXTS}.columnServer`), cell: (row) => row.serverName },
    {
      id: "status",
      header: i18n.fixed(`${TEXTS}.columnStatus`),
      cell: (row) => (
        <StatusIndicator tone={row.status === "active" ? "success" : "danger"}>
          {i18n.fixed(`${TEXTS}.status.${row.status}`)}
        </StatusIndicator>
      ),
    },
    {
      id: "connectedAt",
      header: i18n.fixed(`${TEXTS}.columnConnected`),
      cell: (row) => <time dateTime={row.connectedAt}>{i18n.formatRelativeTime(row.connectedAt)}</time>,
    },
    {
      id: "lastUsedAt",
      header: i18n.fixed(`${TEXTS}.columnLastUsed`),
      cell: (row) =>
        row.lastUsedAt === null ? (
          <Text tone="muted">{i18n.fixed(`${TEXTS}.neverUsed`)}</Text>
        ) : (
          <time dateTime={row.lastUsedAt}>{i18n.formatRelativeTime(row.lastUsedAt)}</time>
        ),
    },
    {
      id: "actions",
      header: i18n.fixed(`${TEXTS}.columnActions`),
      cell: (row) => (
        <>
          {row.status === "broken" ? <ConnectAgain serverId={row.serverId} /> : null}{" "}
          <RevokeConnection connection={row} />
        </>
      ),
    },
  ];
}

/** Why a broken connection of the page cannot be connected again, where that is off. */
function ConnectAgainOff({ connections }: { readonly connections: readonly IConnection[] }) {
  const hasBroken = connections.some((connection) => connection.status === "broken");
  return hasBroken ? <FeatureOffNotice feature="connect_accounts" /> : null;
}

/** Connects a broken connection's account again; nothing in a demo, where it stays broken. */
function ConnectAgain({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const authorize = useConnectAccount(serverId);
  if (useIsFeatureOff("connect_accounts")) return null;
  return (
    <Button
      variant="secondary"
      isLoading={authorize.isPending}
      disabled={authorize.isBusy && !authorize.isPending}
      onClick={authorize.connect}
    >
      {i18n.fixed(authorize.isError ? `${TEXTS}.connectAgainFailed` : `${TEXTS}.connectAgain`)}
    </Button>
  );
}
