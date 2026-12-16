import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { AuditRecord, AuditRecordFilter } from "@fundusstack/mcp-gateway-sdk";
import { useAuditRecords } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Badge,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  Link,
  NavigationIcon,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useRefreshOnFocus } from "../../../hooks/useRefreshOnFocus.ts";
import { AuditFilters } from "./AuditFilters.tsx";
import { AuditRecordPanel } from "./AuditRecordPanel.tsx";
import { auditFilterOf } from "../../../services/auditFilterOf.ts";
import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";
import { auditSearchOf } from "../../../services/auditSearchOf.ts";
import { isFiltered } from "../../../services/isFiltered.ts";
import { rangeProblemOf } from "../../../services/rangeProblemOf.ts";
import { searchParamsOf } from "../../../services/searchParamsOf.ts";
import { Caller } from "./Caller.tsx";
import { decisionTone } from "../constants/decisionTone.ts";
import { ExportButtons } from "./ExportButtons.tsx";
import { RequestReidentificationDialog } from "./RequestReidentificationDialog.tsx";
import { type AuditNames, useAuditNames } from "../hooks/useAuditNames.ts";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.audit`. */
const AUDIT = "pages.audit";

/** Records per page. */
const PAGE_SIZE = 50;

/**
 * `/mcp-gateway/audit`: the pseudonymised audit log of the tenant's calls,
 * filtered by the URL's search parameters, with "why was this blocked?"
 * per record, the export of the filtered range as JSON or OCSF and the way
 * into the four-eyes re-identification.
 */
export function AuditPage() {
  const navigate = useNavigate();
  const path = useConsolePath();
  const search = auditSearchOf(useSearch({ strict: false }));
  // A preset range ends now: fixed when it is chosen or refreshed, so the list's query stays the same while it is shown.
  const [now, setNow] = useState(() => Date.now());
  const filter = auditFilterOf(search, now);
  const setSearch = (next: AuditSearch) => {
    if (next.range !== search.range) setNow(Date.now());
    void navigate({ to: path(consoleAreas.audit), search: searchParamsOf(next), replace: true });
  };
  return (
    <ConsolePage area={consoleAreas.audit} textKey="audit" actions={<AuditActions filter={filter} />}>
      <AuditExplorer
        search={search}
        setSearch={setSearch}
        filter={filter}
        now={now}
        onRefresh={() => setNow(Date.now())}
      />
    </ConsolePage>
  );
}

/** The export of the filtered range and, for who may re-identify, their requests. */
function AuditActions({ filter }: { readonly filter: ReturnType<typeof auditFilterOf> }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  return (
    <>
      <ExportButtons filter={filter} />
      {granted.has(permissions.reidentifyAudit) ? (
        <>
          {" "}
          <Button asChild variant="secondary">
            <RouterLink to={path(consoleAreas.audit, "reidentifications")}>
              {i18n.t(`${AUDIT}.reidentifications`)}
            </RouterLink>
          </Button>
        </>
      ) : null}
    </>
  );
}

interface AuditExplorerProps {
  readonly search: AuditSearch;
  readonly setSearch: (search: AuditSearch) => void;
  readonly filter: ReturnType<typeof auditFilterOf>;
  /** Where a preset range ends. */
  readonly now: number;
  /** Moves a preset range to end now. */
  readonly onRefresh: () => void;
}

function AuditExplorer({ search, setSearch, filter, now, onRefresh }: AuditExplorerProps) {
  const i18n = useI18n();
  const names = useAuditNames();
  const problem = rangeProblemOf(search);
  const { record, ...listed } = search;
  return (
    <>
      <AuditFilters search={search} setSearch={setSearch} names={names} />
      {search.range === "custom" ? null : (
        <Text tone="muted">
          {i18n.t(`${AUDIT}.until`, {
            time: i18n.formatDate(new Date(now).toISOString(), { dateStyle: "medium", timeStyle: "medium" }),
          })}{" "}
          <Button variant="secondary" size="sm" onClick={onRefresh}>
            {i18n.t(`${AUDIT}.refresh`)}
          </Button>
        </Text>
      )}
      {filter === undefined ? (
        <Alert tone="info" title={i18n.t(`${AUDIT}.range.${problem ?? "fromMissing"}`)} />
      ) : (
        // A new filter starts at the first page again.
        <AuditList
          key={JSON.stringify(filter)}
          search={listed}
          filter={filter}
          names={names}
          onRefresh={search.range === "custom" ? undefined : onRefresh}
        />
      )}
      <AuditRecordPanel
        recordId={record}
        search={search}
        setSearch={setSearch}
        names={names}
        onClose={() => setSearch(listed)}
      />
    </>
  );
}

interface AuditListProps {
  readonly search: AuditSearch;
  readonly filter: AuditRecordFilter;
  readonly names: AuditNames;
  /** Moves a preset range to end now; absent for a custom range. */
  readonly onRefresh: (() => void) | undefined;
}

/**
 * The calls of the filtered range, newest first, a page at a time. A call is
 * no event, so the first page of a preset range moves up to now when the
 * viewer comes back to it; a later page stays where the viewer left it.
 */
function AuditList({ search, filter, names, onRefresh }: AuditListProps) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  useRefreshOnFocus(() => {
    if (cursors.length === 1) onRefresh?.();
  });
  const after = cursors.at(-1);
  const records = useAuditRecords({ filter, pageSize: PAGE_SIZE, ...(after === undefined ? {} : { after }) });
  const page = records.data;
  // Asking who is behind a pseudonym from the list cites the calls of it shown on this page.
  const pseudonym = search.principal?.startsWith("psn_") === true ? search.principal : undefined;
  const cited = (page?.items ?? []).filter((item) => item.principal === pseudonym).map((item) => item.id);
  if (records.isError)
    return (
      <Alert
        tone="danger"
        role="alert"
        title={i18n.t(`${AUDIT}.loadFailedTitle`)}
        actions={
          <Button variant="secondary" onClick={() => void records.refetch()}>
            {i18n.t(`${AUDIT}.retry`)}
          </Button>
        }
      >
        {i18n.t(`${AUDIT}.loadFailedDescription`)}
      </Alert>
    );
  if (page !== undefined && page.items.length === 0 && after === undefined && !isFiltered(search))
    return (
      <EmptyState
        icon={<NavigationIcon name="scroll-text" />}
        title={i18n.t(`${AUDIT}.emptyTitle`)}
        description={i18n.t(`${AUDIT}.emptyDescription`)}
      />
    );
  return (
    <>
      {pseudonym !== undefined && cited.length > 0 && granted.has(permissions.reidentifyAudit) ? (
        <RequestReidentificationDialog pseudonym={pseudonym} auditRecordIds={cited} />
      ) : null}
      <DataTable
        columns={columns(i18n, path, search, names)}
        rows={page?.items ?? []}
        getRowId={(row) => row.id}
        caption={i18n.t(`${AUDIT}.caption`)}
        isLoading={records.isPending}
        emptyState={<Text tone="muted">{i18n.t(`${AUDIT}.noResults`)}</Text>}
      />
      {cursors.length === 1 && page?.after === undefined ? null : (
        <nav aria-label={i18n.t(`${AUDIT}.pages`)}>
          <Button
            variant="secondary"
            disabled={cursors.length === 1}
            onClick={() => setCursors((current) => current.slice(0, -1))}
          >
            {i18n.t(`${AUDIT}.previousPage`)}
          </Button>{" "}
          <Button
            variant="secondary"
            disabled={page?.after === undefined}
            onClick={() => setCursors((current) => [...current, page?.after])}
          >
            {i18n.t(`${AUDIT}.nextPage`)}
          </Button>
        </nav>
      )}
    </>
  );
}

/**
 * The columns: when (opens the explanation), who, what, where, the decision and the outcome.
 * Identifiers break anywhere, so long tool names and pseudonyms do not push
 * the decision out of view.
 */
function columns(
  i18n: ConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
  search: AuditSearch,
  names: AuditNames,
): IDataTableColumn<AuditRecord>[] {
  return [
    {
      id: "startedAt",
      header: i18n.t(`${AUDIT}.columnTime`),
      cell: (row) => (
        <Link asChild>
          <RouterLink
            to={path(consoleAreas.audit)}
            search={searchParamsOf({ ...search, record: row.id })}
            data-record={row.id}
            aria-label={i18n.t(`${AUDIT}.explain.${row.decision}`, {
              time: i18n.formatDate(row.startedAt, { dateStyle: "medium", timeStyle: "medium" }),
            })}
          >
            <time dateTime={row.startedAt}>
              {i18n.formatDate(row.startedAt, { dateStyle: "medium", timeStyle: "medium" })}
            </time>
          </RouterLink>
        </Link>
      ),
    },
    { id: "caller", header: i18n.t(`${AUDIT}.columnCaller`), cell: (row) => <Caller record={row} /> },
    {
      id: "item",
      header: i18n.t(`${AUDIT}.columnItem`),
      cell: (row) => (
        <>
          <Code className="break-all">{row.exposedName ?? row.upstreamName ?? row.method}</Code>{" "}
          {row.serverId === null
            ? null
            : (names.server(row.serverId) ?? <Code className="break-all">{row.serverId}</Code>)}
        </>
      ),
    },
    {
      id: "virtualServer",
      header: i18n.t(`${AUDIT}.columnVirtualServer`),
      cell: (row) =>
        names.virtualServer(row.virtualServerId) ?? <Code className="break-all">{row.virtualServerId}</Code>,
    },
    {
      id: "decision",
      header: i18n.t(`${AUDIT}.columnDecision`),
      cell: (row) => (
        <>
          <Badge tone={decisionTone[row.decision]}>{i18n.t(`${AUDIT}.decision.${row.decision}`)}</Badge>{" "}
          {i18n.t(`${AUDIT}.rule.${row.explanation.rule}.title`)}
        </>
      ),
    },
    {
      id: "outcome",
      header: i18n.t(`${AUDIT}.columnOutcome`),
      cell: (row) =>
        row.outcome === null ? (
          <Text tone="muted">{i18n.t(`${AUDIT}.running`)}</Text>
        ) : (
          i18n.t(`${AUDIT}.outcome.${row.outcome}`)
        ),
    },
  ];
}
