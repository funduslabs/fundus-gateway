import type { IAuditRecord } from "@fundusstack/gateway-sdk";
import {
  Badge,
  Code,
  DataTable,
  type IDataTableColumn,
  Link,
  Text,
} from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { searchParamsOf } from "../../../services/searchParamsOf.ts";
import { DECISION_TONE } from "../constants/DECISION_TONE.ts";
import type { IAuditNames } from "../interfaces/IAuditNames.ts";
import type { IAuditTableProps } from "../interfaces/IAuditTableProps.ts";
import { Caller } from "./Caller.tsx";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";

/** Texts of `pages.audit`. */
const AUDIT = "pages.audit";

/**
 * The table of the audit log: when (opens the explanation), who, through which client, what, where, the decision and the outcome.
 * In a recording of the screen only the headers stay readable: an entry is masked as a whole.
 * @param props The records of a page of the audit log.
 * @returns The table.
 */
export function AuditTable({ rows, isLoading, search, names }: IAuditTableProps): ReactElement {
  const i18n = useI18n();
  return (
    <DataTable
      columns={columns(i18n, search, names)}
      rows={rows}
      getRowId={(row) => row.id}
      caption={i18n.t(`${AUDIT}.caption`)}
      isLoading={isLoading}
      emptyState={<Text tone="muted">{i18n.fixed(`${AUDIT}.noResults`)}</Text>}
    />
  );
}

/**
 * The columns: when (opens the explanation), who, through which client, what, where, the decision and the outcome.
 * Identifiers break anywhere, so long tool names and pseudonyms do not push
 * the decision out of view.
 */
function columns(
  i18n: IConsoleI18n,
  search: IAuditSearch,
  names: IAuditNames,
): IDataTableColumn<IAuditRecord>[] {
  return [
    {
      id: "startedAt",
      header: i18n.fixed(`${AUDIT}.columnTime`),
      cell: (row) => <TimeLink record={row} search={search} />,
    },
    {
      id: "caller",
      header: i18n.fixed(`${AUDIT}.columnCaller`),
      cell: (row) => (
        <ProseCell>
          <Caller record={row} />
        </ProseCell>
      ),
    },
    clientColumn(i18n),
    itemColumn(i18n, names),
    virtualServerColumn(i18n, names),
    {
      id: "decision",
      header: i18n.fixed(`${AUDIT}.columnDecision`),
      cell: (row) => (
        <ProseCell>
          <Decision record={row} />
        </ProseCell>
      ),
    },
    outcomeColumn(i18n),
  ];
}

/** The tool or method of the call, with its server by name, or by its id when the session cannot read the name. */
function itemColumn(i18n: IConsoleI18n, names: IAuditNames): IDataTableColumn<IAuditRecord> {
  return {
    id: "item",
    header: i18n.fixed(`${AUDIT}.columnItem`),
    cell: (row) => (
      <ProseCell>
        <Code className="break-all">{row.exposedName ?? row.upstreamName ?? row.method}</Code>{" "}
        {row.serverId === null
          ? null
          : (names.server(row.serverId) ?? <Code className="break-all">{row.serverId}</Code>)}
      </ProseCell>
    ),
  };
}

/** The virtual server of the call by its name, or by its id when the session cannot read the name. */
function virtualServerColumn(i18n: IConsoleI18n, names: IAuditNames): IDataTableColumn<IAuditRecord> {
  return {
    id: "virtualServer",
    header: i18n.fixed(`${AUDIT}.columnVirtualServer`),
    cell: (row) =>
      names.virtualServer(row.virtualServerId) ?? <Code className="break-all">{row.virtualServerId}</Code>,
  };
}

/** What came of the call, or that it still runs. */
function outcomeColumn(i18n: IConsoleI18n): IDataTableColumn<IAuditRecord> {
  return {
    id: "outcome",
    header: i18n.fixed(`${AUDIT}.columnOutcome`),
    cell: (row) =>
      row.outcome === null ? (
        <Text tone="muted">{i18n.t(`${AUDIT}.running`)}</Text>
      ) : (
        i18n.t(`${AUDIT}.outcome.${row.outcome}`)
      ),
  };
}

/** The client of the call by its label, never by its id or name. */
function clientColumn(i18n: IConsoleI18n): IDataTableColumn<IAuditRecord> {
  return {
    id: "client",
    header: i18n.fixed(`${AUDIT}.columnClient`),
    cell: (row) => row.client ?? <Text tone="muted">{i18n.t(`${AUDIT}.noClient`)}</Text>,
  };
}

/** When the call started, as the link that opens its explanation. */
function TimeLink({ record, search }: { readonly record: IAuditRecord; readonly search: IAuditSearch }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const time = i18n.formatDate(record.startedAt, { dateStyle: "medium", timeStyle: "medium" });
  return (
    <Link asChild>
      <RouterLink
        to={path(consoleAreas.audit)}
        search={searchParamsOf({ ...search, record: record.id })}
        data-record={record.id}
        aria-label={i18n.t(`${AUDIT}.explain.${record.decision}`, { time })}
      >
        <time dateTime={record.startedAt}>{time}</time>
      </RouterLink>
    </Link>
  );
}

/** The decision of a call and the rule that made it. */
function Decision({ record }: { readonly record: IAuditRecord }) {
  const i18n = useI18n();
  return (
    <>
      <Badge tone={DECISION_TONE[record.decision]}>{i18n.t(`${AUDIT}.decision.${record.decision}`)}</Badge>{" "}
      {i18n.t(`${AUDIT}.rule.${record.explanation.rule}.title`)}
    </>
  );
}
