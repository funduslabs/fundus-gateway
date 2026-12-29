import type { IVirtualServer } from "@fundusstack/gateway-sdk";
import { useVirtualServers } from "@fundusstack/gateway-sdk/react";
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  Field,
  type IDataTableColumn,
  Input,
  NavigationIcon,
  Text,
} from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { useDeferredValue, useState, type ReactElement } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { hasSeveralPages } from "../../../services/hasSeveralPages.ts";
import { isFirstPageEmpty } from "../../../services/isFirstPageEmpty.ts";
import { virtualServerListColumns } from "../services/virtualServerListColumns.tsx";

/** Texts of `pages.virtualServers`. */
const LIST = "pages.virtualServers";

/**
 * `/gateway/virtual-servers`: the tenant's virtual servers, and where new ones are created.
 * @returns The page.
 */
export function VirtualServersPage(): ReactElement {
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
      <RouterLink to={path(consoleAreas.virtualServers, "new")}>{i18n.fixed(`${LIST}.create`)}</RouterLink>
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
  const columns = virtualServerListColumns(i18n, path, serverName);
  const page = virtualServers.data;
  if (isFirstPageEmpty(page, after) && query === "") {
    return <VirtualServerListEmpty />;
  }
  return (
    <>
      <VirtualServerListSearch
        search={search}
        onChange={(value) => {
          setSearch(value);
          setCursors([undefined]);
        }}
      />
      <VirtualServerListTable virtualServers={virtualServers} columns={columns} />
      {hasSeveralPages(cursors, page?.after) ? (
        <VirtualServerListPages cursors={cursors} next={page?.after} setCursors={setCursors} />
      ) : null}
    </>
  );
}

/** That there is no virtual server yet, with where to create one. */
function VirtualServerListEmpty() {
  const i18n = useI18n();
  return (
    <EmptyState
      icon={<NavigationIcon name="layers" />}
      title={i18n.fixed(`${LIST}.emptyTitle`)}
      description={i18n.fixed(`${LIST}.emptyDescription`)}
      actions={<CreateButton />}
    />
  );
}

/** The search over name, URL name and description. */
function VirtualServerListSearch(props: {
  readonly search: string;
  readonly onChange: (value: string) => void;
}) {
  const i18n = useI18n();
  return (
    <Field label={i18n.fixed(`${LIST}.search`)}>
      <Input
        type="search"
        value={props.search}
        maxLength={100}
        onChange={(event) => props.onChange(event.target.value)}
        leading={<NavigationIcon name="search" />}
      />
    </Field>
  );
}

/** The table of the current page, or why it cannot be read. */
function VirtualServerListTable(props: {
  readonly virtualServers: ReturnType<typeof useVirtualServers>;
  readonly columns: readonly IDataTableColumn<IVirtualServer>[];
}) {
  const i18n = useI18n();
  const { virtualServers, columns } = props;
  if (virtualServers.isError) {
    return (
      <Alert
        tone="danger"
        role="alert"
        title={i18n.fixed(`${LIST}.loadFailedTitle`)}
        actions={
          <Button variant="secondary" onClick={() => void virtualServers.refetch()}>
            {i18n.fixed(`${LIST}.retry`)}
          </Button>
        }
      >
        {i18n.fixed(`${LIST}.loadFailedDescription`)}
      </Alert>
    );
  }
  return (
    <DataTable
      columns={columns}
      rows={virtualServers.data?.items ?? []}
      getRowId={(row) => row.id}
      caption={i18n.t(`${LIST}.title`)}
      isLoading={virtualServers.isPending}
      emptyState={<Text tone="muted">{i18n.fixed(`${LIST}.noResults`)}</Text>}
    />
  );
}

/** The previous and next page. */
function VirtualServerListPages(props: {
  readonly cursors: readonly (string | undefined)[];
  readonly next: string | undefined;
  readonly setCursors: (
    change: (current: readonly (string | undefined)[]) => readonly (string | undefined)[],
  ) => void;
}) {
  const i18n = useI18n();
  const { cursors, next, setCursors } = props;
  return (
    <nav aria-label={i18n.t(`${LIST}.pages`)}>
      <Button
        variant="secondary"
        disabled={cursors.length === 1}
        onClick={() => setCursors((current) => current.slice(0, -1))}
      >
        {i18n.fixed(`${LIST}.previousPage`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={next === undefined}
        onClick={() => setCursors((current) => [...current, next])}
      >
        {i18n.fixed(`${LIST}.nextPage`)}
      </Button>
    </nav>
  );
}
