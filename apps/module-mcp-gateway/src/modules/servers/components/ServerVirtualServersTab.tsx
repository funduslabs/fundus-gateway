import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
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
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useAllVirtualServers } from "../hooks/useAllVirtualServers.ts";
import type { IServerVirtualServersTabProps } from "../interfaces/IServerVirtualServersTabProps.ts";

/** Texts of `pages.servers.virtualServers`. */
const USED = "pages.servers.virtualServers";

/** A virtual server that uses tools of the server, with how many. */
interface UsingRow {
  /** The virtual server. */
  readonly virtualServer: IVirtualServer;
  /** How many of its tools are the server's. */
  readonly toolCount: number;
}

/**
 * The virtual servers that bundle tools of this server: what blocking it affects.
 * @param props The server the tab shows.
 * @returns The tab.
 */
export function ServerVirtualServersTab({ server }: IServerVirtualServersTabProps) {
  const i18n = useI18n();
  const path = useConsolePath();
  const all = useAllVirtualServers();
  const rows: UsingRow[] = (all.data ?? []).flatMap((virtualServer) => {
    const toolCount = virtualServer.tools.filter((tool) => tool.serverId === server.id).length;
    return toolCount === 0 ? [] : [{ virtualServer, toolCount }];
  });
  return (
    <PageSection title={i18n.t(`${USED}.title`)} description={i18n.t(`${USED}.description`)}>
      {all.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${USED}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void all.refetch()}>
              {i18n.t("pages.servers.retry")}
            </Button>
          }
        >
          {i18n.t("pages.servers.loadFailedDescription")}
        </Alert>
      ) : (
        <DataTable
          columns={usingColumns(i18n, path)}
          rows={rows}
          getRowId={(row) => row.virtualServer.id}
          caption={i18n.t(`${USED}.caption`)}
          isLoading={all.isPending}
          emptyState={<Text tone="muted">{i18n.t(`${USED}.none`)}</Text>}
        />
      )}
    </PageSection>
  );
}

/** The columns of the table: the virtual server and how many of its tools are this server's. */
function usingColumns(
  i18n: IConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
): IDataTableColumn<UsingRow>[] {
  return [
    {
      id: "name",
      header: i18n.t(`${USED}.columnName`),
      cell: (row) => (
        <>
          <Link asChild>
            <RouterLink to={path(consoleAreas.virtualServers, row.virtualServer.id)}>
              {row.virtualServer.name}
            </RouterLink>
          </Link>{" "}
          <Code>{row.virtualServer.slug}</Code>
        </>
      ),
    },
    {
      id: "tools",
      header: i18n.t(`${USED}.columnTools`),
      cell: (row) => i18n.t("pages.servers.toolCount", { count: row.toolCount }),
    },
  ];
}
