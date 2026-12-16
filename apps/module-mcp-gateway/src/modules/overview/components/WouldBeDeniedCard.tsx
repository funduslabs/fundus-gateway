import type { WouldBeDenials } from "@fundusstack/mcp-gateway-sdk";
import { useWouldBeDenials } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { DataTable, type IDataTableColumn, Text } from "@fundusstack/ui";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { AuditLink, NameOrId, OpenButton } from "./AuditLink.tsx";
import { countColumns } from "../services/countColumns.ts";
import { overviewNamesOf } from "../services/overviewCards.ts";
import { auditLinkOf, type OverviewPeriod, type OverviewRange } from "../services/overviewPeriod.ts";
import { OVERVIEW, QuestionCard } from "./QuestionCard.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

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
 */
export function WouldBeDeniedCard({
  period,
  range,
}: {
  readonly period: OverviewPeriod;
  readonly range: OverviewRange;
}) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const summary = useWouldBeDenials(range);
  const named = overviewNamesOf(granted).servers;
  const data = summary.data;
  return (
    <QuestionCard
      textKey="wouldBeDenied"
      answer={summary}
      actions={
        data === undefined || data.calls === 0 ? null : (
          <OpenButton to={path(consoleAreas.audit)} search={auditLinkOf(data, { decision: "observed" })}>
            {i18n.t(`${WOULD}.open`)}
          </OpenButton>
        )
      }
    >
      {data === undefined ? null : data.calls === 0 ? (
        <Text>{i18n.t(`${WOULD}.none`, { period: i18n.t(`${OVERVIEW}.periodText.${period}`) })}</Text>
      ) : (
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
            columns={toolColumns(i18n, data, named)}
            rows={data.groups.slice(0, TOP)}
            getRowId={(row) => row.id}
            caption={i18n.t(`${WOULD}.caption`)}
          />
          {data.truncated || data.groups.length > TOP ? (
            <Text tone="muted">{i18n.t(`${WOULD}.truncated`)}</Text>
          ) : null}
        </>
      )}
    </QuestionCard>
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
  i18n: ConsoleI18n,
  range: OverviewRange,
  named: boolean,
): IDataTableColumn<WouldBeDenials>[] {
  return [
    {
      id: "tool",
      header: i18n.t(`${OVERVIEW}.columnTool`),
      cell: (row) => (
        <AuditLink
          range={range}
          filter={{
            decision: "observed",
            ...(row.toolId === null ? { server: row.serverId } : { tool: row.toolId }),
          }}
        >
          {named && row.toolId !== null ? (
            <ToolName serverId={row.serverId} toolId={row.toolId} />
          ) : (
            <NameOrId name={null} id={row.toolId ?? row.serverId} />
          )}
        </AuditLink>
      ),
    },
    {
      id: "server",
      header: i18n.t(`${OVERVIEW}.columnServer`),
      cell: (row) => (named ? <ServerName id={row.serverId} /> : <NameOrId name={null} id={row.serverId} />),
    },
    ...countColumns<WouldBeDenials>(i18n),
  ];
}
