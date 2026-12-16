import type { UsageOverview } from "@fundusstack/mcp-gateway-sdk";
import { useUsageOverview } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { DataTable, type IDataTableColumn, Text } from "@fundusstack/ui";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { AuditLink, NameOrId, OpenButton } from "./AuditLink.tsx";
import { usageColumns } from "../services/countColumns.ts";
import { overviewNamesOf } from "../services/overviewCards.ts";
import { auditLinkOf, type OverviewPeriod, type OverviewRange } from "../services/overviewPeriod.ts";
import { OVERVIEW, QuestionCard } from "./QuestionCard.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.overview.usage`. */
const USAGE = `${OVERVIEW}.usage`;

/**
 * "Which clients access which systems?": the calls of the period per
 * virtual server, the endpoint MCP clients are set up with, and per server
 * behind it (`GET /v1/overview/usage`). Not per client: a client with a
 * single user would name that person.
 */
export function UsageCard({
  period,
  range,
}: {
  readonly period: OverviewPeriod;
  readonly range: OverviewRange;
}) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const names = overviewNamesOf(granted);
  const usage = useUsageOverview(range);
  const data = usage.data;
  return (
    <QuestionCard
      textKey="usage"
      answer={usage}
      actions={
        data === undefined || data.calls === 0 ? null : (
          <OpenButton to={path(consoleAreas.audit)} search={auditLinkOf(data)}>
            {i18n.t(`${USAGE}.open`)}
          </OpenButton>
        )
      }
    >
      {data === undefined ? null : data.calls === 0 ? (
        <Text>{i18n.t(`${USAGE}.none`, { period: i18n.t(`${OVERVIEW}.periodText.${period}`) })}</Text>
      ) : (
        <>
          <Text weight="medium">
            {i18n.t(`${USAGE}.summary`, {
              calls: i18n.t(`${OVERVIEW}.calls`, { count: data.calls }),
              people: i18n.t(`${OVERVIEW}.people`, { count: data.people }),
              servers: i18n.t(`${OVERVIEW}.servers`, { count: data.servers }),
              virtualServers: i18n.t(`${OVERVIEW}.virtualServers`, { count: data.virtualServers }),
              period: i18n.t(`${OVERVIEW}.periodText.${period}`),
            })}
          </Text>
          {data.byVirtualServer.length === 0 ? null : (
            <DataTable
              columns={virtualServerColumns(i18n, data, names.virtualServers)}
              rows={[...data.byVirtualServer]}
              getRowId={(row) => row.virtualServerId}
              caption={i18n.t(`${USAGE}.byVirtualServerCaption`)}
            />
          )}
          {data.byServer.length === 0 ? null : (
            <DataTable
              columns={serverColumns(i18n, data, names.servers)}
              rows={[...data.byServer]}
              getRowId={(row) => row.serverId}
              caption={i18n.t(`${USAGE}.byServerCaption`)}
            />
          )}
          {data.truncated.servers || data.truncated.virtualServers ? (
            <Text tone="muted">{i18n.t(`${USAGE}.truncated`)}</Text>
          ) : null}
        </>
      )}
    </QuestionCard>
  );
}

function virtualServerColumns(
  i18n: ConsoleI18n,
  range: OverviewRange,
  named: boolean,
): IDataTableColumn<UsageOverview["byVirtualServer"][number]>[] {
  return [
    {
      id: "virtualServer",
      header: i18n.t(`${USAGE}.columnVirtualServer`),
      cell: (row) => (
        <AuditLink range={range} filter={{ virtualServer: row.virtualServerId }}>
          <NameOrId name={named ? row.virtualServerName : null} id={row.virtualServerId} />
        </AuditLink>
      ),
    },
    ...usageColumns<UsageOverview["byVirtualServer"][number]>(i18n),
  ];
}

function serverColumns(
  i18n: ConsoleI18n,
  range: OverviewRange,
  named: boolean,
): IDataTableColumn<UsageOverview["byServer"][number]>[] {
  return [
    {
      id: "server",
      header: i18n.t(`${OVERVIEW}.columnServer`),
      cell: (row) => (
        <AuditLink range={range} filter={{ server: row.serverId }}>
          <NameOrId name={named ? row.serverName : null} id={row.serverId} />
        </AuditLink>
      ),
    },
    ...usageColumns<UsageOverview["byServer"][number]>(i18n),
  ];
}
