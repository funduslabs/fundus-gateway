import type { Server } from "@fundusstack/mcp-gateway-sdk";
import { useServers } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  Field,
  Input,
  Link,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
  Switch,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink, useNavigate, useSearch } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { ServerStatus } from "../../../components/ServerStatus.tsx";
import { serverStatusFilterOf } from "../../../services/serverStatusFilterOf.ts";
import { serverStatusFilters } from "../../../constants/serverStatusFilters.ts";
import type { ServerStatusFilter } from "../../../interfaces/ServerStatusFilter.ts";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.servers`. */
const LIST = "pages.servers";

/** `/mcp-gateway/servers`: the tenant's registered servers, and where new ones are registered. */
export function ServersPage() {
  return (
    <ConsolePage area={consoleAreas.servers} textKey="servers" actions={<RegisterButton />}>
      <ServerList />
    </ConsolePage>
  );
}

function RegisterButton() {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Button asChild variant="primary">
      <RouterLink to={path(consoleAreas.servers, "new")}>{i18n.t(`${LIST}.register`)}</RouterLink>
    </Button>
  );
}

/**
 * The servers by name, a page at a time, filtered by status (in the URL's
 * `status`, so the overview links to the blocked ones), by owner (the
 * session's user) and by a search over name, description and prefix.
 */
function ServerList() {
  const i18n = useI18n();
  const { principal } = usePlatform();
  const path = useConsolePath();
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const status = serverStatusFilterOf(useSearch({ strict: false }));
  const setStatus = (next: ServerStatusFilter) =>
    void navigate({
      to: path(consoleAreas.servers),
      search: next === "all" ? {} : { status: next },
      replace: true,
    });
  const [mine, setMine] = useState(false);
  const query = useDeferredValue(search.trim());
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const statuses = serverStatusFilters[status];
  const filtered = query !== "" || statuses !== undefined || mine;
  const servers = useServers({
    sort: "name",
    filter: {
      ...(query === "" ? {} : { search: query }),
      ...(statuses === undefined ? {} : { status: statuses }),
      ...(mine ? { owner: [principal.id] } : {}),
    },
    ...(after === undefined ? {} : { after }),
  });
  const restart = () => setCursors([undefined]);

  const page = servers.data;
  if (page !== undefined && page.items.length === 0 && !filtered && after === undefined) {
    return (
      <EmptyState
        icon={<NavigationIcon name="server" />}
        title={i18n.t(`${LIST}.emptyTitle`)}
        description={i18n.t(`${LIST}.emptyDescription`)}
        actions={<RegisterButton />}
      />
    );
  }
  return (
    <>
      <SegmentedControl
        aria-label={i18n.t(`${LIST}.filterStatus`)}
        value={status}
        onValueChange={(value) => {
          setStatus(value as ServerStatusFilter);
          restart();
        }}
      >
        {Object.keys(serverStatusFilters).map((filter) => (
          <SegmentedControlItem key={filter} value={filter}>
            {i18n.t(`${LIST}.filter.${filter}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <Field label={i18n.t(`${LIST}.search`)}>
        <Input
          type="search"
          value={search}
          maxLength={100}
          onChange={(event) => {
            setSearch(event.target.value);
            restart();
          }}
          leading={<NavigationIcon name="search" />}
        />
      </Field>
      <Field label={i18n.t(`${LIST}.filterMine`)} orientation="horizontal" controlPlacement="start">
        <Switch
          checked={mine}
          onCheckedChange={(checked) => {
            setMine(checked);
            restart();
          }}
        />
      </Field>
      {servers.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${LIST}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void servers.refetch()}>
              {i18n.t(`${LIST}.retry`)}
            </Button>
          }
        >
          {i18n.t(`${LIST}.loadFailedDescription`)}
        </Alert>
      ) : (
        <DataTable
          columns={listColumns(i18n, path)}
          rows={page?.items ?? []}
          getRowId={(row) => row.id}
          caption={i18n.t(`${LIST}.title`)}
          isLoading={servers.isPending}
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

/** The number of tools the server's last discovery found. */
function ToolCount({ server }: { readonly server: Server }) {
  const i18n = useI18n();
  const tools = useAllServerTools(server.id);
  if (server.discoveredAt === null) return <Text tone="muted">{i18n.t(`${LIST}.notDiscovered`)}</Text>;
  if (tools.data === undefined) return null;
  return <>{i18n.t(`${LIST}.toolCount`, { count: tools.data.length })}</>;
}

/** The columns of the list: name and prefix, status, owner, tools, last discovery. */
function listColumns(i18n: ConsoleI18n, path: ReturnType<typeof useConsolePath>): IDataTableColumn<Server>[] {
  return [
    {
      id: "name",
      header: i18n.t(`${LIST}.columnName`),
      cell: (row) => (
        <>
          <Link asChild>
            <RouterLink to={path(consoleAreas.servers, row.id)}>{row.name}</RouterLink>
          </Link>{" "}
          <Code>{row.prefix}</Code>
        </>
      ),
    },
    {
      id: "status",
      header: i18n.t(`${LIST}.columnStatus`),
      cell: (row) => <ServerStatus status={row.status} />,
    },
    {
      id: "owner",
      header: i18n.t(`${LIST}.columnOwner`),
      cell: (row) => <PrincipalName principal={row.owner} />,
    },
    { id: "tools", header: i18n.t(`${LIST}.columnTools`), cell: (row) => <ToolCount server={row} /> },
    {
      id: "discoveredAt",
      header: i18n.t(`${LIST}.columnDiscovered`),
      cell: (row) =>
        row.discoveredAt === null ? (
          <Text tone="muted">{i18n.t(`${LIST}.notDiscovered`)}</Text>
        ) : (
          <time dateTime={row.discoveredAt}>{i18n.formatRelativeTime(row.discoveredAt)}</time>
        ),
    },
  ];
}
