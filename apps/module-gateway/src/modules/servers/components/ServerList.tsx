import { useServers } from "@fundusstack/gateway-sdk/react";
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
} from "@fundusstack/module-sdk/components";
import { useDeferredValue, useState, type ReactElement } from "react";
import { SERVER_STATUS_FILTERS } from "../../../constants/SERVER_STATUS_FILTERS.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { hasSeveralPages } from "../../../services/hasSeveralPages.ts";
import { isFirstPageEmpty } from "../../../services/isFirstPageEmpty.ts";
import { isKeyOf } from "../../../services/isKeyOf.ts";
import { useServerListFilters } from "../hooks/useServerListFilters.ts";
import type { IServerListFilters } from "../interfaces/IServerListFilters.ts";
import { RegisterButton } from "./RegisterButton.tsx";
import { ServerListResults } from "./ServerListResults.tsx";

/** Texts of `pages.servers`. */
const LIST = "pages.servers";

/**
 * The servers by name, a page at a time, filtered by status (in the URL's
 * `status`, so the overview links to the blocked ones), by owner (the
 * session's user) and by a search over name, description and prefix.
 * @returns The list, or the way to register the first server.
 */
export function ServerList(): ReactElement {
  const { principal } = usePlatform();
  const filters = useServerListFilters();
  const query = useDeferredValue(filters.search.trim());
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const filter = serverFilterOf(query, filters, principal.id);
  const servers = useServers({ sort: "name", filter, ...(after === undefined ? {} : { after }) });
  const page = servers.data;
  // Without a search, a status or the owner the filter is empty.
  if (isFirstPageEmpty(page, after) && Object.keys(filter).length === 0) return <ServerListEmpty />;
  return (
    <>
      <ServerListFilters filters={filters} restart={() => setCursors([undefined])} />
      <ServerListResults servers={servers} />
      {hasSeveralPages(cursors, page?.after) ? (
        <ServerListPages cursors={cursors} setCursors={setCursors} after={page?.after} />
      ) : null}
    </>
  );
}

/**
 * The filter of the servers: the search, the statuses and the owner, each only where it is set.
 * @param query The search, trimmed.
 * @param filters The status filter and whether only the session's servers are shown.
 * @param owner The session's user.
 * @returns The filter.
 */
function serverFilterOf(query: string, filters: IServerListFilters, owner: string) {
  const statuses = SERVER_STATUS_FILTERS[filters.status];
  return {
    ...(query === "" ? {} : { search: query }),
    ...(statuses === undefined ? {} : { status: statuses }),
    ...(filters.isMine ? { owner: [owner] } : {}),
  };
}

/** The way to register the first server. */
function ServerListEmpty() {
  const i18n = useI18n();
  return (
    <EmptyState
      icon={<NavigationIcon name="server" />}
      title={i18n.fixed(`${LIST}.emptyTitle`)}
      description={i18n.fixed(`${LIST}.emptyDescription`)}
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
        className="self-start"
        aria-label={i18n.t(`${LIST}.filterStatus`)}
        value={filters.status}
        onValueChange={(value) => {
          if (isKeyOf(SERVER_STATUS_FILTERS, value)) filters.setStatus(value);
          restart();
        }}
      >
        {Object.keys(SERVER_STATUS_FILTERS).map((filter) => (
          <SegmentedControlItem key={filter} value={filter}>
            {i18n.fixed(`${LIST}.filter.${filter}`)}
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
      <Field label={i18n.fixed(`${LIST}.search`)}>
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
      <Field label={i18n.fixed(`${LIST}.filterMine`)} orientation="horizontal" controlPlacement="start">
        <Switch
          checked={filters.isMine}
          onCheckedChange={(checked) => {
            filters.setIsMine(checked);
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
  readonly cursors: readonly (string | undefined)[];
  readonly setCursors: (
    update: (current: readonly (string | undefined)[]) => readonly (string | undefined)[],
  ) => void;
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
        {i18n.fixed(`${LIST}.previousPage`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={after === undefined}
        onClick={() => setCursors((current) => [...current, after])}
      >
        {i18n.fixed(`${LIST}.nextPage`)}
      </Button>
    </nav>
  );
}
