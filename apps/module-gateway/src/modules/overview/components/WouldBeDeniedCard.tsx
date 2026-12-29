import type { IWouldBeDenials, IWouldBeDenialsSummary } from "@fundusstack/gateway-sdk";
import { useWouldBeDenials } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { DataTable, type IDataTableColumn, Text } from "@fundusstack/module-sdk/components";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import type { IWouldBeDeniedCardProps } from "../interfaces/IWouldBeDeniedCardProps.ts";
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

/** Texts of `pages.overview.wouldBeDenied`. */
const WOULD = `${OVERVIEW}.wouldBeDenied`;

/** The most tools the card lists, as the other cards. */
const TOP = 10;

/**
 * "What would enforcement block?": the calls observe mode let through
 * without a permission in the period, per tool, each linking to its
 * records (`GET /v1/would-be-denials`). Tools and servers
 * are named as the overview names them: only to who may
 * read servers, by their current name (not the one the audit recorded);
 * anyone else, and a removed tool, shows its id.
 * @param props The period the card counts, and its range.
 * @returns The card.
 */
export function WouldBeDeniedCard({ period, range }: IWouldBeDeniedCardProps): ReactElement {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const summary = useWouldBeDenials(range);
  const isNamed = overviewNamesOf(granted).canNameServers;
  const data = summary.data;
  return (
    <QuestionCard
      textKey="wouldBeDenied"
      answer={summary}
      actions={
        data === undefined || data.calls === 0 ? null : (
          <OpenButton to={path(consoleAreas.audit)} search={auditLinkOf(data, { decision: "observed" })}>
            {i18n.fixed(`${WOULD}.open`)}
          </OpenButton>
        )
      }
    >
      {data === undefined ? null : data.calls === 0 ? (
        <Text>{i18n.t(`${WOULD}.none`, { period: i18n.t(`${OVERVIEW}.periodText.${period}`) })}</Text>
      ) : (
        <WouldBeDeniedCardAnswer data={data} period={period} isNamed={isNamed} />
      )}
    </QuestionCard>
  );
}

/** The calls enforcement would have blocked in the period, counted and per tool. */
function WouldBeDeniedCardAnswer({
  data,
  period,
  isNamed,
}: {
  readonly data: IWouldBeDenialsSummary;
  readonly period: IOverviewPeriod;
  readonly isNamed: boolean;
}) {
  const i18n = useI18n();
  return (
    <>
      <Text weight="medium">
        {i18n.t(`${WOULD}.summary`, {
          calls: i18n.t(`${OVERVIEW}.calls`, { count: data.calls }),
          people: i18n.t(`${OVERVIEW}.people`, { count: data.people }),
          tools: i18n.t(`${OVERVIEW}.tools`, { count: data.tools }),
          period: i18n.t(`${OVERVIEW}.periodText.${period}`),
        })}
      </Text>
      <DataTable
        columns={toolColumns(i18n, data, isNamed)}
        rows={data.groups.slice(0, TOP)}
        getRowId={(row) => row.id}
        caption={i18n.t(`${WOULD}.caption`)}
      />
      {data.hasMoreGroups || data.groups.length > TOP ? (
        <Text tone="muted">{i18n.fixed(`${WOULD}.truncated`)}</Text>
      ) : null}
    </>
  );
}

/** The current name of a tool, or its id while its server's tools load or once it is removed. */
function ToolName({ serverId, toolId }: { readonly serverId: string; readonly toolId: string }) {
  const tools = useAllServerTools(serverId);
  return <NameOrId name={tools.data?.find((tool) => tool.id === toolId)?.name ?? null} id={toolId} />;
}

/** The current name of a server, or its id while the servers load, for who may read them. */
function ServerName({ id }: { readonly id: string }) {
  const servers = useAllServers();
  return <NameOrId name={servers.data?.find((server) => server.id === id)?.name ?? null} id={id} />;
}

function toolColumns(
  i18n: IConsoleI18n,
  range: IOverviewRange,
  isNamed: boolean,
): IDataTableColumn<IWouldBeDenials>[] {
  return [
    {
      id: "tool",
      header: i18n.fixed(`${OVERVIEW}.columnTool`),
      cell: (row) => (
        <AuditLink
          range={range}
          filter={{
            decision: "observed",
            ...(row.toolId === null ? { server: row.serverId } : { tool: row.toolId }),
          }}
        >
          {isNamed && row.toolId !== null ? (
            <ToolName serverId={row.serverId} toolId={row.toolId} />
          ) : (
            <NameOrId name={null} id={row.toolId ?? row.serverId} />
          )}
        </AuditLink>
      ),
    },
    {
      id: "server",
      header: i18n.fixed(`${OVERVIEW}.columnServer`),
      cell: (row) =>
        isNamed ? <ServerName id={row.serverId} /> : <NameOrId name={null} id={row.serverId} />,
    },
    ...countColumns<IWouldBeDenials>(i18n),
  ];
}
