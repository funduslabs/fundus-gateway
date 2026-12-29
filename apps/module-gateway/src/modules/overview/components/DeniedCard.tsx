import type { IDenialsOverview } from "@fundusstack/gateway-sdk";
import { useDenialsOverview } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { DataTable, type IDataTableColumn, Text } from "@fundusstack/module-sdk/components";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import type { IDeniedCardProps } from "../interfaces/IDeniedCardProps.ts";
import type { IOverviewPeriod } from "../interfaces/IOverviewPeriod.ts";
import type { IOverviewRange } from "../interfaces/IOverviewRange.ts";
import { auditLinkOf } from "../services/auditLinkOf.ts";
import { countColumns } from "../services/countColumns.ts";
import { overviewNamesOf } from "../services/overviewNamesOf.ts";
import { AuditLink } from "./AuditLink.tsx";
import { NameOrId } from "./NameOrId.tsx";
import { OpenButton } from "./OpenButton.tsx";
import { QuestionCard } from "./QuestionCard.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.overview.denied`. */
const DENIED = `${OVERVIEW}.denied`;

/**
 * "What was blocked?": the denied calls of the period with their callers
 * by pseudonym, per reason, server and tool, each linking to its records
 * in the audit explorer (`GET /v1/overview/denials`).
 * @param props The period the card counts, and its range.
 * @returns The card.
 */
export function DeniedCard({ period, range }: IDeniedCardProps): ReactElement {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const isNamed = overviewNamesOf(granted).canNameServers;
  const denials = useDenialsOverview(range);
  const data = denials.data;
  return (
    <QuestionCard
      textKey="denied"
      answer={denials}
      actions={
        data === undefined || data.calls === 0 ? null : (
          <OpenButton to={path(consoleAreas.audit)} search={auditLinkOf(data, { decision: "denied" })}>
            {i18n.fixed(`${DENIED}.open`)}
          </OpenButton>
        )
      }
    >
      {data === undefined ? null : data.calls === 0 ? (
        <Text>{i18n.t(`${DENIED}.none`, { period: i18n.t(`${OVERVIEW}.periodText.${period}`) })}</Text>
      ) : (
        <DeniedCardAnswer data={data} period={period} isNamed={isNamed} />
      )}
    </QuestionCard>
  );
}

/** The denied calls of the period, counted and per reason, server and tool. */
function DeniedCardAnswer({
  data,
  period,
  isNamed,
}: {
  readonly data: IDenialsOverview;
  readonly period: IOverviewPeriod;
  readonly isNamed: boolean;
}) {
  const i18n = useI18n();
  return (
    <>
      <Text weight="medium">
        {i18n.t(`${DENIED}.summary`, {
          calls: i18n.t(`${OVERVIEW}.calls`, { count: data.calls }),
          people: i18n.t(`${OVERVIEW}.people`, { count: data.people }),
          tools: i18n.t(`${OVERVIEW}.tools`, { count: data.tools }),
          servers: i18n.t(`${OVERVIEW}.servers`, { count: data.servers }),
          period: i18n.t(`${OVERVIEW}.periodText.${period}`),
        })}
      </Text>
      <DeniedCardTables data={data} isNamed={isNamed} />
      {data.hasMoreServers || data.hasMoreTools ? (
        <Text tone="muted">{i18n.fixed(`${DENIED}.truncated`)}</Text>
      ) : null}
    </>
  );
}

/** The denied calls per reason, server and tool, each table only when it has rows. */
function DeniedCardTables({ data, isNamed }: { readonly data: IDenialsOverview; readonly isNamed: boolean }) {
  const i18n = useI18n();
  return (
    <>
      {data.byReason.length === 0 ? null : (
        <DataTable
          columns={reasonColumns(i18n)}
          rows={[...data.byReason]}
          getRowId={(row) => row.reason}
          caption={i18n.t(`${DENIED}.byReasonCaption`)}
        />
      )}
      {data.byServer.length === 0 ? null : (
        <DataTable
          columns={serverColumns(i18n, data, isNamed)}
          rows={[...data.byServer]}
          getRowId={(row) => row.serverId}
          caption={i18n.t(`${DENIED}.byServerCaption`)}
        />
      )}
      {data.byTool.length === 0 ? null : (
        <DataTable
          columns={toolColumns(i18n, data, isNamed)}
          rows={[...data.byTool]}
          getRowId={(row) => row.toolId}
          caption={i18n.t(`${DENIED}.byToolCaption`)}
        />
      )}
    </>
  );
}

function reasonColumns(i18n: IConsoleI18n): IDataTableColumn<IDenialsOverview["byReason"][number]>[] {
  return [
    {
      id: "reason",
      header: i18n.fixed(`${DENIED}.columnReason`),
      cell: (row) => i18n.fixed(`pages.audit.rule.${row.reason}.title`),
    },
    ...countColumns<IDenialsOverview["byReason"][number]>(i18n),
  ];
}

function serverColumns(
  i18n: IConsoleI18n,
  range: IOverviewRange,
  isNamed: boolean,
): IDataTableColumn<IDenialsOverview["byServer"][number]>[] {
  return [
    {
      id: "server",
      header: i18n.fixed(`${OVERVIEW}.columnServer`),
      cell: (row) => (
        <AuditLink range={range} filter={{ decision: "denied", server: row.serverId }}>
          <NameOrId name={isNamed ? row.serverName : null} id={row.serverId} />
        </AuditLink>
      ),
    },
    ...countColumns<IDenialsOverview["byServer"][number]>(i18n),
  ];
}

function toolColumns(
  i18n: IConsoleI18n,
  range: IOverviewRange,
  isNamed: boolean,
): IDataTableColumn<IDenialsOverview["byTool"][number]>[] {
  return [
    {
      id: "tool",
      header: i18n.fixed(`${OVERVIEW}.columnTool`),
      cell: (row) => (
        <AuditLink range={range} filter={{ decision: "denied", tool: row.toolId }}>
          <NameOrId name={isNamed ? row.toolName : null} id={row.toolId} />
        </AuditLink>
      ),
    },
    {
      id: "server",
      header: i18n.fixed(`${OVERVIEW}.columnServer`),
      cell: (row) => <NameOrId name={isNamed ? row.serverName : null} id={row.serverId} />,
    },
    ...countColumns<IDenialsOverview["byTool"][number]>(i18n),
  ];
}
