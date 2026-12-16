import type { VirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { useVirtualServers } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Badge,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  Field,
  Input,
  Link,
  NavigationIcon,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.virtualServers`. */
const LIST = "pages.virtualServers";

/** `/mcp-gateway/virtual-servers`: the tenant's virtual servers, and where new ones are created. */
export function VirtualServersPage() {
  return (
    <ConsolePage area={consoleAreas.virtualServers} textKey="virtualServers" actions={<CreateButton />}>
      <VirtualServerList />
    </ConsolePage>
  );
}

function CreateButton() {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Button asChild variant="primary">
      <RouterLink to={path(consoleAreas.virtualServers, "new")}>{i18n.t(`${LIST}.create`)}</RouterLink>
    </Button>
  );
}

/**
 * The virtual servers by name, a page at a time, with a search over name,
 * URL name and description. The last change stands in for the last
 * activity until the audit log records calls.
 */
function VirtualServerList() {
  const i18n = useI18n();
  const path = useConsolePath();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim());
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const virtualServers = useVirtualServers({
    sort: "name",
    ...(query === "" ? {} : { filter: { search: query } }),
    ...(after === undefined ? {} : { after }),
  });
  const servers = useAllServers();
  const serverName = (id: string) => servers.data?.find((server) => server.id === id)?.name;

  const columns = listColumns(i18n, path, serverName);

  const page = virtualServers.data;
  if (page !== undefined && page.items.length === 0 && query === "" && after === undefined) {
    return (
      <EmptyState
        icon={<NavigationIcon name="layers" />}
        title={i18n.t(`${LIST}.emptyTitle`)}
        description={i18n.t(`${LIST}.emptyDescription`)}
        actions={<CreateButton />}
      />
    );
  }
  return (
    <>
      <Field label={i18n.t(`${LIST}.search`)}>
        <Input
          type="search"
          value={search}
          maxLength={100}
          onChange={(event) => {
            setSearch(event.target.value);
            setCursors([undefined]);
          }}
          leading={<NavigationIcon name="search" />}
        />
      </Field>
      {virtualServers.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${LIST}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void virtualServers.refetch()}>
              {i18n.t(`${LIST}.retry`)}
            </Button>
          }
        >
          {i18n.t(`${LIST}.loadFailedDescription`)}
        </Alert>
      ) : (
        <DataTable
          columns={columns}
          rows={page?.items ?? []}
          getRowId={(row) => row.id}
          caption={i18n.t(`${LIST}.title`)}
          isLoading={virtualServers.isPending}
          emptyState={<Text tone="muted">{i18n.t(`${LIST}.noResults`)}</Text>}
        />
      )}
      {cursors.length === 1 && page?.after === undefined ? null : (
        <nav aria-label={i18n.t(`${LIST}.pages`)}>
          <Button
            variant="secondary"
            disabled={cursors.length === 1}
            onClick={() => setCursors((current) => current.slice(0, -1))}
          >
            {i18n.t(`${LIST}.previousPage`)}
          </Button>{" "}
          <Button
            variant="secondary"
            disabled={page?.after === undefined}
            onClick={() => setCursors((current) => [...current, page?.after])}
          >
            {i18n.t(`${LIST}.nextPage`)}
          </Button>
        </nav>
      )}
    </>
  );
}

/** The columns of the list: name and URL name, tools, servers, last change. */
function listColumns(
  i18n: ConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
  serverName: (id: string) => string | undefined,
): IDataTableColumn<VirtualServer>[] {
  return [
    {
      id: "name",
      header: i18n.t(`${LIST}.columnName`),
      cell: (row) => (
        <>
          <Link asChild>
            <RouterLink to={path(consoleAreas.virtualServers, row.id)}>{row.name}</RouterLink>
          </Link>{" "}
          <Code>{row.slug}</Code>
        </>
      ),
    },
    {
      id: "tools",
      header: i18n.t(`${LIST}.columnTools`),
      cell: (row) => {
        const unavailable = row.tools.filter((tool) => !tool.available).length;
        return (
          <>
            {i18n.t(`${LIST}.toolCount`, { count: row.tools.length })}
            {unavailable === 0 ? null : (
              <>
                {" "}
                <Badge tone="warning">{i18n.t(`${LIST}.unavailableCount`, { count: unavailable })}</Badge>
              </>
            )}
          </>
        );
      },
    },
    {
      id: "servers",
      header: i18n.t(`${LIST}.columnServers`),
      cell: (row) => {
        const names = [...new Set(row.tools.map((tool) => tool.serverId))].map(
          (id) => serverName(id) ?? i18n.t(`${LIST}.status.serverRemoved`),
        );
        return names.length === 0 ? (
          <Text tone="muted">{i18n.t(`${LIST}.noServers`)}</Text>
        ) : (
          names.join(", ")
        );
      },
    },
    {
      id: "updatedAt",
      header: i18n.t(`${LIST}.columnUpdated`),
      cell: (row) => <time dateTime={row.updatedAt}>{i18n.formatRelativeTime(row.updatedAt)}</time>,
    },
  ];
}
