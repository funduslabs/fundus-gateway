import { useServers } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Button,
  EmptyState,
  Field,
  Input,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
  Switch,
} from "@fundusstack/ui";
import { useDeferredValue, useState } from "react";
import { SERVER_STATUS_FILTERS } from "../../../constants/SERVER_STATUS_FILTERS.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IServerStatusFilter } from "../../../interfaces/IServerStatusFilter.ts";
import { useServerListFilters } from "../hooks/useServerListFilters.ts";
import type { IServerListFilters } from "../interfaces/IServerListFilters.ts";
import { RegisterButton } from "./RegisterButton.tsx";
import { ServerListResults } from "./ServerListResults.tsx";

/** Texts of `pages.servers`. */
const LIST = "pages.servers";

/** The cursors of the pages before the current one, and the current one's. */
type Cursors = readonly (string | undefined)[];

/**
 * The servers by name, a page at a time, filtered by status (in the URL's
 * `status`, so the overview links to the blocked ones), by owner (the
 * session's user) and by a search over name, description and prefix.
 * @returns The list, or the way to register the first server.
 */
export function ServerList() {
  const { principal } = usePlatform();
  const filters = useServerListFilters();
  const query = useDeferredValue(filters.search.trim());
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<Cursors>([undefined]);
  const after = cursors.at(-1);
  const statuses = SERVER_STATUS_FILTERS[filters.status];
  const filtered = query !== "" || statuses !== undefined || filters.mine;
  const servers = useServers({
    sort: "name",
    filter: {
      ...(query === "" ? {} : { search: query }),
      ...(statuses === undefined ? {} : { status: statuses }),
      ...(filters.mine ? { owner: [principal.id] } : {}),
    },
    ...(after === undefined ? {} : { after }),
  });
  const page = servers.data;
  if (page !== undefined && page.items.length === 0 && !filtered && after === undefined)
    return <ServerListEmpty />;
  return (
    <>
      <ServerListFilters filters={filters} restart={() => setCursors([undefined])} />
      <ServerListResults servers={servers} />
      {cursors.length === 1 && page?.after === undefined ? null : (
        <ServerListPages cursors={cursors} setCursors={setCursors} after={page?.after} />
      )}
    </>
  );
}

/** The way to register the first server. */
function ServerListEmpty() {
  const i18n = useI18n();
  return (
    <EmptyState
      icon={<NavigationIcon name="server" />}
      title={i18n.t(`${LIST}.emptyTitle`)}
      description={i18n.t(`${LIST}.emptyDescription`)}
      actions={<RegisterButton />}
    />
  );
}

/** The status filter; a change starts again at the first page. */
function ServerListFilters({
  filters,
  restart,
}: {
  readonly filters: IServerListFilters;
  readonly restart: () => void;
}) {
  const i18n = useI18n();
  return (
    <>
      <SegmentedControl
        aria-label={i18n.t(`${LIST}.filterStatus`)}
        value={filters.status}
        onValueChange={(value) => {
          filters.setStatus(value as IServerStatusFilter);
          restart();
        }}
      >
        {Object.keys(SERVER_STATUS_FILTERS).map((filter) => (
          <SegmentedControlItem key={filter} value={filter}>
            {i18n.t(`${LIST}.filter.${filter}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <ServerListSearch filters={filters} restart={restart} />
    </>
  );
}

/** The search and the owner filter; a change starts again at the first page. */
function ServerListSearch({
  filters,
  restart,
}: {
  readonly filters: IServerListFilters;
  readonly restart: () => void;
}) {
  const i18n = useI18n();
  return (
    <>
      <Field label={i18n.t(`${LIST}.search`)}>
        <Input
          type="search"
          value={filters.search}
          maxLength={100}
          onChange={(event) => {
            filters.setSearch(event.target.value);
            restart();
          }}
          leading={<NavigationIcon name="search" />}
        />
      </Field>
      <Field label={i18n.t(`${LIST}.filterMine`)} orientation="horizontal" controlPlacement="start">
        <Switch
          checked={filters.mine}
          onCheckedChange={(checked) => {
            filters.setMine(checked);
            restart();
          }}
        />
      </Field>
    </>
  );
}

/** The previous and the next page. */
function ServerListPages({
  cursors,
  setCursors,
  after,
}: {
  readonly cursors: Cursors;
  readonly setCursors: (update: (current: Cursors) => Cursors) => void;
  readonly after: string | undefined;
}) {
  const i18n = useI18n();
  return (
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
        disabled={after === undefined}
        onClick={() => setCursors((current) => [...current, after])}
      >
        {i18n.t(`${LIST}.nextPage`)}
      </Button>
    </nav>
  );
}
