import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { WouldBeDenials } from "@fundusstack/mcp-gateway-sdk";
import { useWouldBeDenials } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  Link,
  PageSection,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.access.wouldBeDenials`. */
const DENIALS = "pages.access.wouldBeDenials";

/** The range counted: the gateway's default, the seven days before now. */
const DAYS = 7;

/**
 * What enforcement would have blocked in the last seven days, for people
 * who may read the audit log (`mcp-gateway.read_audit`): one sentence with
 * the totals, and per tool the calls and distinct callers with a link to
 * their audit records. Callers are counted by pseudonym and never named.
 */
export function WouldBeDenialsSection({ serverId }: { readonly serverId?: string }) {
  const { permissions: granted } = usePlatform();
  if (!granted.has(permissions.readAudit)) return null;
  return <WouldBeDenialsSummary serverId={serverId} />;
}

function WouldBeDenialsSummary({ serverId }: { readonly serverId: string | undefined }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  // Only who may open a server's access gets a link to it.
  const linkServers = [permissions.manageServers, permissions.approveServers, stopPermission].some(
    (permission) => granted.has(permission),
  );
  const summary = useWouldBeDenials(serverId === undefined ? undefined : { serverIds: [serverId] });
  const servers = useAllServers();
  const serverName = (id: string) => servers.data?.find((server) => server.id === id)?.name ?? id;
  const data = summary.data;
  return (
    <PageSection title={i18n.t(`${DENIALS}.title`)} description={i18n.t(`${DENIALS}.description`)}>
      {summary.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${DENIALS}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void summary.refetch()}>
              {i18n.t("pages.access.retry")}
            </Button>
          }
        >
          {i18n.t("pages.access.loadFailedDescription")}
        </Alert>
      ) : data === undefined ? null : data.calls === 0 ? (
        <Text>{i18n.t(`${DENIALS}.none`, { count: DAYS })}</Text>
      ) : (
        <>
          <Text weight="medium">
            {i18n.t(`${DENIALS}.summary`, {
              calls: i18n.t(`${DENIALS}.calls`, { count: data.calls }),
              people: i18n.t(`${DENIALS}.people`, { count: data.people }),
              tools: i18n.t(`${DENIALS}.tools`, { count: data.tools }),
              days: i18n.t(`${DENIALS}.days`, { count: DAYS }),
            })}
          </Text>
          {data.truncated ? <Text tone="muted">{i18n.t(`${DENIALS}.truncated`)}</Text> : null}
        </>
      )}
      {data === undefined || data.calls === 0 ? null : (
        <DataTable
          columns={denialColumns(i18n, path, serverName, { from: data.from, to: data.to }, linkServers)}
          rows={[...data.groups]}
          getRowId={(row) => row.id}
          caption={i18n.t(`${DENIALS}.caption`)}
        />
      )}
    </PageSection>
  );
}

function denialColumns(
  i18n: ConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
  serverName: (id: string) => string,
  range: { readonly from: string; readonly to: string },
  linkServers: boolean,
): IDataTableColumn<WouldBeDenials>[] {
  return [
    {
      id: "tool",
      header: i18n.t(`${DENIALS}.columnTool`),
      cell: (row) => (
        <>
          <Code>{row.toolName ?? row.toolId ?? row.id}</Code>{" "}
          {linkServers ? (
            <Link asChild>
              <RouterLink to={path(consoleAreas.access, "servers", row.serverId)}>
                {serverName(row.serverId)}
              </RouterLink>
            </Link>
          ) : (
            serverName(row.serverId)
          )}
        </>
      ),
    },
    {
      id: "calls",
      header: i18n.t(`${DENIALS}.columnCalls`),
      cell: (row) => i18n.formatNumber(row.calls),
    },
    {
      id: "people",
      header: i18n.t(`${DENIALS}.columnPeople`),
      cell: (row) => i18n.formatNumber(row.people),
    },
    {
      id: "lastCalledAt",
      header: i18n.t(`${DENIALS}.columnLast`),
      cell: (row) => <time dateTime={row.lastCalledAt}>{i18n.formatRelativeTime(row.lastCalledAt)}</time>,
    },
    {
      id: "records",
      header: i18n.t(`${DENIALS}.columnRecords`),
      cell: (row) => (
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
            {i18n.t(`${DENIALS}.records`)}
          </RouterLink>
        </Link>
      ),
    },
  ];
}
