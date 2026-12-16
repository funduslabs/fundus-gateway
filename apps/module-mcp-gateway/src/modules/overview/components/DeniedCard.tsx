import type { DenialsOverview } from "@fundusstack/mcp-gateway-sdk";
import { useDenialsOverview } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { DataTable, type IDataTableColumn, Text } from "@fundusstack/ui";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { AuditLink, NameOrId, OpenButton } from "./AuditLink.tsx";
import { countColumns } from "../services/countColumns.ts";
import { overviewNamesOf } from "../services/overviewCards.ts";
import { auditLinkOf, type OverviewPeriod, type OverviewRange } from "../services/overviewPeriod.ts";
import { OVERVIEW, QuestionCard } from "./QuestionCard.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.overview.denied`. */
const DENIED = `${OVERVIEW}.denied`;

/**
 * "What was blocked?": the denied calls of the period with their callers
 * by pseudonym, per reason, server and tool, each linking to its records
 * in the audit explorer (`GET /v1/overview/denials`).
 */
export function DeniedCard({
  period,
  range,
}: {
  readonly period: OverviewPeriod;
  readonly range: OverviewRange;
}) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const named = overviewNamesOf(granted).servers;
  const denials = useDenialsOverview(range);
  const data = denials.data;
  return (
    <QuestionCard
      textKey="denied"
      answer={denials}
      actions={
        data === undefined || data.calls === 0 ? null : (
          <OpenButton to={path(consoleAreas.audit)} search={auditLinkOf(data, { decision: "denied" })}>
            {i18n.t(`${DENIED}.open`)}
          </OpenButton>
        )
      }
    >
      {data === undefined ? null : data.calls === 0 ? (
        <Text>{i18n.t(`${DENIED}.none`, { period: i18n.t(`${OVERVIEW}.periodText.${period}`) })}</Text>
      ) : (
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
              columns={serverColumns(i18n, data, named)}
              rows={[...data.byServer]}
              getRowId={(row) => row.serverId}
              caption={i18n.t(`${DENIED}.byServerCaption`)}
            />
          )}
          {data.byTool.length === 0 ? null : (
            <DataTable
              columns={toolColumns(i18n, data, named)}
              rows={[...data.byTool]}
              getRowId={(row) => row.toolId}
              caption={i18n.t(`${DENIED}.byToolCaption`)}
            />
          )}
          {data.truncated.servers || data.truncated.tools ? (
            <Text tone="muted">{i18n.t(`${DENIED}.truncated`)}</Text>
          ) : null}
        </>
      )}
    </QuestionCard>
  );
}

function reasonColumns(i18n: ConsoleI18n): IDataTableColumn<DenialsOverview["byReason"][number]>[] {
  return [
    {
      id: "reason",
      header: i18n.t(`${DENIED}.columnReason`),
      cell: (row) => i18n.t(`pages.audit.rule.${row.reason}.title`),
    },
    ...countColumns<DenialsOverview["byReason"][number]>(i18n),
  ];
}

function serverColumns(
  i18n: ConsoleI18n,
  range: OverviewRange,
  named: boolean,
): IDataTableColumn<DenialsOverview["byServer"][number]>[] {
  return [
    {
      id: "server",
      header: i18n.t(`${OVERVIEW}.columnServer`),
      cell: (row) => (
        <AuditLink range={range} filter={{ decision: "denied", server: row.serverId }}>
          <NameOrId name={named ? row.serverName : null} id={row.serverId} />
        </AuditLink>
      ),
    },
    ...countColumns<DenialsOverview["byServer"][number]>(i18n),
  ];
}

function toolColumns(
  i18n: ConsoleI18n,
  range: OverviewRange,
  named: boolean,
): IDataTableColumn<DenialsOverview["byTool"][number]>[] {
  return [
    {
      id: "tool",
      header: i18n.t(`${OVERVIEW}.columnTool`),
      cell: (row) => (
        <AuditLink range={range} filter={{ decision: "denied", tool: row.toolId }}>
          <NameOrId name={named ? row.toolName : null} id={row.toolId} />
        </AuditLink>
      ),
    },
    {
      id: "server",
      header: i18n.t(`${OVERVIEW}.columnServer`),
      cell: (row) => <NameOrId name={named ? row.serverName : null} id={row.serverId} />,
    },
    ...countColumns<DenialsOverview["byTool"][number]>(i18n),
  ];
}
