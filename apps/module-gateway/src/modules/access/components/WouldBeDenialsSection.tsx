import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IWouldBeDenials, IWouldBeDenialsSummary as Summary } from "@fundusstack/gateway-sdk";
import { useWouldBeDenials } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Code, DataTable, type IDataTableColumn, Link, Text } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IDenialColumnsArgs } from "../interfaces/IDenialColumnsArgs.ts";
import type { IDenialRange } from "../interfaces/IDenialRange.ts";
import type { IWouldBeDenialsSectionProps } from "../interfaces/IWouldBeDenialsSectionProps.ts";
import { AccessLoadFailed } from "./AccessLoadFailed.tsx";

/** Texts of `pages.access.wouldBeDenials`. */
const DENIALS = "pages.access.wouldBeDenials";

/** The range counted: the gateway's default, the seven days before now. */
const DAYS = 7;

/**
 * What enforcement would have blocked in the last seven days, for people
 * who may read the audit log (`gateway.read_audit`): one sentence with
 * the totals, and per tool the calls and distinct callers with a link to
 * their audit records. Callers are counted by pseudonym and never named.
 * @param props The server whose would-be denials are counted; the whole tenant when left out.
 * @returns The section, or nothing without the permission.
 */
export function WouldBeDenialsSection({ serverId }: IWouldBeDenialsSectionProps): ReactElement | null {
  const { permissions: granted } = usePlatform();
  if (!granted.has(PERMISSIONS.readAudit)) return null;
  return <WouldBeDenialsSummary serverId={serverId} />;
}

/** The totals and the table of the would-be denials of the server or the tenant. */
function WouldBeDenialsSummary({ serverId }: { readonly serverId: string | undefined }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  // Only who may open a server's access gets a link to it.
  const canLinkServers = [PERMISSIONS.manageServers, PERMISSIONS.approveServers, stopPermission].some(
    (permission) => granted.has(permission),
  );
  const summary = useWouldBeDenials(serverId === undefined ? undefined : { serverIds: [serverId] });
  const servers = useAllServers();
  const serverName = (id: string) => servers.data?.find((server) => server.id === id)?.name ?? id;
  const data = summary.data;
  return (
    <ConsoleSection title={i18n.fixed(`${DENIALS}.title`)} description={i18n.fixed(`${DENIALS}.description`)}>
      {summary.isError ? (
        <AccessLoadFailed
          title={i18n.fixed(`${DENIALS}.loadFailedTitle`)}
          onRetry={() => void summary.refetch()}
        />
      ) : data === undefined ? null : (
        <DenialTotals data={data} />
      )}
      {data === undefined || data.calls === 0 ? null : (
        <DataTable
          columns={denialColumns({
            i18n,
            serverName,
            range: { from: data.from, to: data.to },
            canLinkServers,
          })}
          rows={[...data.groups]}
          getRowId={(row) => row.id}
          caption={i18n.t(`${DENIALS}.caption`)}
        />
      )}
    </ConsoleSection>
  );
}

/** One sentence with the totals, or that nothing would have been blocked. */
function DenialTotals({ data }: { readonly data: Summary }) {
  const i18n = useI18n();
  if (data.calls === 0) return <Text>{i18n.t(`${DENIALS}.none`, { count: DAYS })}</Text>;
  return (
    <>
      <Text weight="medium">
        {i18n.t(`${DENIALS}.summary`, {
          calls: i18n.t(`${DENIALS}.calls`, { count: data.calls }),
          people: i18n.t(`${DENIALS}.people`, { count: data.people }),
          tools: i18n.t(`${DENIALS}.tools`, { count: data.tools }),
          days: i18n.t(`${DENIALS}.days`, { count: DAYS }),
        })}
      </Text>
      {data.hasMoreGroups ? <Text tone="muted">{i18n.fixed(`${DENIALS}.truncated`)}</Text> : null}
    </>
  );
}

/** The tool of a row with its server, linked to who has access to it where `canLinkServer`. */
function DeniedTool({
  row,
  serverName,
  canLinkServer,
}: {
  readonly row: IWouldBeDenials;
  readonly serverName: string;
  readonly canLinkServer: boolean;
}) {
  const path = useConsolePath();
  return (
    <>
      <Code>{row.toolName ?? row.toolId ?? row.id}</Code>{" "}
      {canLinkServer ? (
        <Link asChild>
          <RouterLink to={path(consoleAreas.access, "servers", row.serverId)}>{serverName}</RouterLink>
        </Link>
      ) : (
        serverName
      )}
    </>
  );
}

/** The link to a row's audit records in the counted range. */
function DenialRecords({ row, range }: { readonly row: IWouldBeDenials; readonly range: IDenialRange }) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Link asChild>
      <RouterLink
        to={path(consoleAreas.audit)}
        search={{
          decision: "observed",
          ...(row.toolId === null ? { server: row.serverId } : { tool: row.toolId }),
          from: range.from,
          to: range.to,
        }}
      >
        {i18n.fixed(`${DENIALS}.records`)}
      </RouterLink>
    </Link>
  );
}

/**
 * The columns of the would-be denials: tool, calls, people, last call, records.
 * @param args The console's texts, the servers' names, the range counted and whether servers are linked.
 * @returns The columns.
 */
function denialColumns({
  i18n,
  serverName,
  range,
  canLinkServers,
}: IDenialColumnsArgs): IDataTableColumn<IWouldBeDenials>[] {
  return [
    {
      id: "tool",
      header: i18n.fixed(`${DENIALS}.columnTool`),
      cell: (row) => (
        <DeniedTool row={row} serverName={serverName(row.serverId)} canLinkServer={canLinkServers} />
      ),
    },
    {
      id: "calls",
      header: i18n.fixed(`${DENIALS}.columnCalls`),
      cell: (row) => i18n.formatNumber(row.calls),
    },
    {
      id: "people",
      header: i18n.fixed(`${DENIALS}.columnPeople`),
      cell: (row) => i18n.formatNumber(row.people),
    },
    {
      id: "lastCalledAt",
      header: i18n.fixed(`${DENIALS}.columnLast`),
      cell: (row) => <time dateTime={row.lastCalledAt}>{i18n.formatRelativeTime(row.lastCalledAt)}</time>,
    },
    {
      id: "records",
      header: i18n.fixed(`${DENIALS}.columnRecords`),
      cell: (row) => <DenialRecords row={row} range={range} />,
    },
  ];
}
