import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { WouldBeDenials } from "@funduslabs/mcp-gateway-sdk";
import { useWouldBeDenials } from "@funduslabs/mcp-gateway-sdk/react";
import { type PlatformI18n, usePlatform } from "@funduslabs/module-sdk";
import { DataTable, type DataTableColumn, Text } from "@funduslabs/ui";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { useConsolePath } from "../../console/useConsolePath.ts";
import { stopPermission } from "../access/accessData.ts";
import { useAllServers } from "../virtualServers/useServerDirectory.ts";
import { AuditLink, NameOrId, OpenButton } from "./AuditLink.tsx";
import { countColumns } from "./countColumns.ts";
import { auditLinkOf, type OverviewPeriod, type OverviewRange } from "./overviewPeriod.ts";
import { OVERVIEW, QuestionCard } from "./QuestionCard.tsx";

/** Texts of `pages.overview.wouldBeDenied`. */
const WOULD = `${OVERVIEW}.wouldBeDenied`;

/** The most tools the card lists, as the other cards (ADR 0031 §1). */
const TOP = 10;

/**
 * "What would enforcement block?": the calls observe mode let through
 * without a permission in the period, per tool, each linking to its
 * records (`GET /v1/would-be-denials`, ADR 0026 §3). Tools and servers
 * are named as the overview names them (ADR 0031 §1): only to who may
 * read servers, by their current name; anyone else sees ids.
 */
export function WouldBeDeniedCard({
  period,
  range,
}: {
  readonly period: OverviewPeriod;
  readonly range: OverviewRange;
}) {
  const { i18n, permissions: granted } = usePlatform();
  const path = useConsolePath();
  const summary = useWouldBeDenials(range);
  const named = [permissions.manageServers, permissions.approveServers, stopPermission].some((permission) =>
    granted.has(permission),
  );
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

/** The current name of a server, or its id while the servers load, for who may read them. */
function ServerName({ id }: { readonly id: string }) {
  const servers = useAllServers();
  return <NameOrId name={servers.data?.find((server) => server.id === id)?.name ?? null} id={id} />;
}

function toolColumns(
  i18n: PlatformI18n,
  range: OverviewRange,
  named: boolean,
): DataTableColumn<WouldBeDenials>[] {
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
          <NameOrId name={named ? row.toolName : null} id={row.toolId ?? row.serverId} />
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
