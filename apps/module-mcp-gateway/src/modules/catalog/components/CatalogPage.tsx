import type { CatalogVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { useCatalogVirtualServers } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Badge,
  Button,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  Field,
  Input,
  Link,
  NavigationIcon,
  Switch,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { catalogToolsInOrder, serversToConnectOf } from "../services/catalogTools.ts";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.catalog`. */
const LIST = "pages.catalog";

/** `/mcp-gateway/catalog`: the virtual servers and tools a person may use, and how to connect a client. */
export function CatalogPage() {
  return (
    <ConsolePage area={consoleAreas.catalog} textKey="catalog">
      <CatalogList />
    </ConsolePage>
  );
}

/**
 * The virtual servers of the catalog by name, a page at a time, with a
 * search over their names, descriptions and tools. Only the tools the person
 * can use now are shown unless they ask for the others too (default-deny):
 * those come with why not and what to do.
 */
function CatalogList() {
  const i18n = useI18n();
  const path = useConsolePath();
  const [search, setSearch] = useState("");
  const [everything, setEverything] = useState(false);
  const query = useDeferredValue(search.trim());
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const catalog = useCatalogVirtualServers({
    sort: "name",
    filter: { ...(query === "" ? {} : { search: query }), ...(everything ? {} : { usable: "true" }) },
    ...(after === undefined ? {} : { after }),
  });
  const page = catalog.data;
  // A page filtered by usability can be empty with more to read: the next one takes its
  // place, set while rendering so the empty page is never shown; its query has a new key, so this runs once.
  const skipTo = page !== undefined && page.items.length === 0 ? page.after : undefined;
  if (skipTo !== undefined && skipTo !== after) setCursors([...cursors.slice(0, -1), skipTo]);
  const nothing =
    page !== undefined && page.items.length === 0 && page.after === undefined && cursors.length === 1;
  const showEverything = (next: boolean) => {
    setEverything(next);
    setCursors([undefined]);
  };

  if (nothing && query === "" && everything) {
    return (
      <EmptyState
        icon={<NavigationIcon name="book-open" />}
        title={i18n.t(`${LIST}.emptyTitle`)}
        description={i18n.t(`${LIST}.emptyDescription`)}
      />
    );
  }
  return (
    <>
      <Field label={i18n.t(`${LIST}.search`)} description={i18n.t(`${LIST}.searchDescription`)}>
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
      <Field
        label={i18n.t(`${LIST}.showEverything`)}
        description={i18n.t(`${LIST}.showEverythingDescription`)}
        orientation="horizontal"
        controlPlacement="start"
      >
        <Switch checked={everything} onCheckedChange={showEverything} />
      </Field>
      {catalog.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${LIST}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void catalog.refetch()}>
              {i18n.t(`${LIST}.retry`)}
            </Button>
          }
        >
          {i18n.t(`${LIST}.loadFailedDescription`)}
        </Alert>
      ) : nothing && query === "" ? (
        <EmptyState
          icon={<NavigationIcon name="book-open" />}
          title={i18n.t(`${LIST}.nothingUsableTitle`)}
          description={i18n.t(`${LIST}.nothingUsableDescription`)}
          actions={
            <Button variant="secondary" onClick={() => showEverything(true)}>
              {i18n.t(`${LIST}.showEverythingAction`)}
            </Button>
          }
        />
      ) : (
        <DataTable
          columns={listColumns(i18n, path)}
          rows={page?.items ?? []}
          getRowId={(row) => row.id}
          caption={i18n.t(`${LIST}.title`)}
          isLoading={catalog.isPending || skipTo !== undefined}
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

/** The columns of the list: virtual server, tools, your account, connect a client. */
function listColumns(
  i18n: ConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
): IDataTableColumn<CatalogVirtualServer>[] {
  return [
    {
      id: "name",
      header: i18n.t(`${LIST}.columnName`),
      cell: (row) => (
        <>
          <Link asChild>
            <RouterLink to={path(consoleAreas.catalog, row.id)}>{row.name}</RouterLink>
          </Link>
          {row.description === "" ? null : <Text tone="muted">{row.description}</Text>}
        </>
      ),
    },
    {
      id: "tools",
      header: i18n.t(`${LIST}.columnTools`),
      cell: (row) => {
        const usable = row.tools.filter((tool) => tool.usable).length;
        return (
          <>
            {catalogToolsInOrder(row.tools)
              .map((tool) => tool.title ?? tool.name)
              .join(", ")}
            {usable === row.tools.length ? null : (
              <>
                {" "}
                <Badge tone="neutral">
                  {i18n.t(`${LIST}.notUsableCount`, { count: row.tools.length - usable })}
                </Badge>
              </>
            )}
          </>
        );
      },
    },
    {
      id: "account",
      header: i18n.t(`${LIST}.columnAccount`),
      cell: (row) => {
        const servers = serversToConnectOf(row);
        return servers.length === 0 ? (
          <Text tone="muted">{i18n.t(`${LIST}.accountReady`)}</Text>
        ) : (
          <Badge tone="warning">
            {i18n.t(`${LIST}.accountMissing`, {
              names: servers.map((server) => server.serverName).join(", "),
            })}
          </Badge>
        );
      },
    },
    {
      id: "setup",
      header: i18n.t(`${LIST}.columnSetup`),
      cell: (row) => (
        <Button asChild variant="secondary">
          <RouterLink
            to={path(consoleAreas.catalog, row.id)}
            aria-label={i18n.t(`${LIST}.setUpNamed`, { name: row.name })}
          >
            {i18n.t(`${LIST}.setUp`)}
          </RouterLink>
        </Button>
      ),
    },
  ];
}
