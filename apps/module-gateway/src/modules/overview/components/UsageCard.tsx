import type { IUsageOverview } from "@fundusstack/gateway-sdk";
import { useUsageOverview } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { DataTable, type IDataTableColumn, Text } from "@fundusstack/module-sdk/components";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import type { IUsageCardProps } from "../interfaces/IUsageCardProps.ts";
import type { IOverviewPeriod } from "../interfaces/IOverviewPeriod.ts";
import type { IOverviewRange } from "../interfaces/IOverviewRange.ts";
import { auditLinkOf } from "../services/auditLinkOf.ts";
import { overviewNamesOf } from "../services/overviewNamesOf.ts";
import type { IOverviewNames } from "../interfaces/IOverviewNames.ts";
import { usageColumns } from "../services/usageColumns.ts";
import { AuditLink } from "./AuditLink.tsx";
import { NameOrId } from "./NameOrId.tsx";
import { OpenButton } from "./OpenButton.tsx";
import { QuestionCard } from "./QuestionCard.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.overview.usage`. */
const USAGE = `${OVERVIEW}.usage`;

/**
 * "Which clients access which systems?": the calls of the period per
 * virtual server, the endpoint MCP clients are set up with, and per server
 * behind it (`GET /v1/overview/usage`). Not per client: a client with a
 * single user would name that person.
 * @param props The period the card counts, and its range.
 * @returns The card.
 */
export function UsageCard({ period, range }: IUsageCardProps): ReactElement {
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
            {i18n.fixed(`${USAGE}.open`)}
          </OpenButton>
        )
      }
    >
      {data === undefined ? null : data.calls === 0 ? (
        <Text>{i18n.t(`${USAGE}.none`, { period: i18n.t(`${OVERVIEW}.periodText.${period}`) })}</Text>
      ) : (
        <UsageCardAnswer data={data} period={period} names={names} />
      )}
    </QuestionCard>
  );
}

/** The calls of the period, counted and per virtual server and server. */
function UsageCardAnswer({
  data,
  period,
  names,
}: {
  readonly data: IUsageOverview;
  readonly period: IOverviewPeriod;
  readonly names: IOverviewNames;
}) {
  const i18n = useI18n();
  return (
    <>
      <Text weight="medium">{summaryOf(i18n, data, period)}</Text>
      {data.byVirtualServer.length === 0 ? null : (
        <DataTable
          columns={virtualServerColumns(i18n, data, names.canNameVirtualServers)}
          rows={[...data.byVirtualServer]}
          getRowId={(row) => row.virtualServerId}
          caption={i18n.t(`${USAGE}.byVirtualServerCaption`)}
        />
      )}
      {data.byServer.length === 0 ? null : (
        <DataTable
          columns={serverColumns(i18n, data, names.canNameServers)}
          rows={[...data.byServer]}
          getRowId={(row) => row.serverId}
          caption={i18n.t(`${USAGE}.byServerCaption`)}
        />
      )}
      {data.hasMoreServers || data.hasMoreVirtualServers ? (
        <Text tone="muted">{i18n.fixed(`${USAGE}.truncated`)}</Text>
      ) : null}
    </>
  );
}

/** The calls of the period counted in a sentence. */
function summaryOf(i18n: IConsoleI18n, data: IUsageOverview, period: IOverviewPeriod): string {
  return i18n.t(`${USAGE}.summary`, {
    calls: i18n.t(`${OVERVIEW}.calls`, { count: data.calls }),
    people: i18n.t(`${OVERVIEW}.people`, { count: data.people }),
    servers: i18n.t(`${OVERVIEW}.servers`, { count: data.servers }),
    virtualServers: i18n.t(`${OVERVIEW}.virtualServers`, { count: data.virtualServers }),
    period: i18n.t(`${OVERVIEW}.periodText.${period}`),
  });
}

function virtualServerColumns(
  i18n: IConsoleI18n,
  range: IOverviewRange,
  isNamed: boolean,
): IDataTableColumn<IUsageOverview["byVirtualServer"][number]>[] {
  return [
    {
      id: "virtualServer",
      header: i18n.fixed(`${USAGE}.columnVirtualServer`),
      cell: (row) => (
        <AuditLink range={range} filter={{ virtualServer: row.virtualServerId }}>
          <NameOrId name={isNamed ? row.virtualServerName : null} id={row.virtualServerId} />
        </AuditLink>
      ),
    },
    ...usageColumns<IUsageOverview["byVirtualServer"][number]>(i18n),
  ];
}

function serverColumns(
  i18n: IConsoleI18n,
  range: IOverviewRange,
  isNamed: boolean,
): IDataTableColumn<IUsageOverview["byServer"][number]>[] {
  return [
    {
      id: "server",
      header: i18n.fixed(`${OVERVIEW}.columnServer`),
      cell: (row) => (
        <AuditLink range={range} filter={{ server: row.serverId }}>
          <NameOrId name={isNamed ? row.serverName : null} id={row.serverId} />
        </AuditLink>
      ),
    },
    ...usageColumns<IUsageOverview["byServer"][number]>(i18n),
  ];
}
