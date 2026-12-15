import type { Server, VirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { type PlatformI18n, usePlatform } from "@funduslabs/module-sdk";
import {
  Alert,
  Button,
  Code,
  DataTable,
  type DataTableColumn,
  Link,
  PageSection,
  Text,
} from "@funduslabs/ui";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { collect, PAGE_SIZE } from "../../console/readAll.ts";
import { useConsolePath } from "../../console/useConsolePath.ts";

/** Texts of `pages.servers.virtualServers`. */
const USED = "pages.servers.virtualServers";

/** A virtual server that uses tools of the server, with how many. */
interface UsingRow {
  readonly virtualServer: VirtualServer;
  readonly toolCount: number;
}

/** The virtual servers that bundle tools of this server: what blocking it affects. */
export function ServerVirtualServersTab({ server }: { readonly server: Server }) {
  const { i18n } = usePlatform();
  const path = useConsolePath();
  const { client, ...scope } = useMcpGatewayClient();
  const all = useQuery({
    queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "all"),
    queryFn: () => collect(client.virtualServers.list({ sort: "name", pageSize: PAGE_SIZE })),
  });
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
          loading={all.isPending}
          emptyState={<Text tone="muted">{i18n.t(`${USED}.none`)}</Text>}
        />
      )}
    </PageSection>
  );
}

/** The columns of the table: the virtual server and how many of its tools are this server's. */
function usingColumns(
  i18n: PlatformI18n,
  path: ReturnType<typeof useConsolePath>,
): DataTableColumn<UsingRow>[] {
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
