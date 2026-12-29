import {
  Alert,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  Link,
  Text,
} from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useAllVirtualServers } from "../hooks/useAllVirtualServers.ts";
import type { IServerVirtualServersTabProps } from "../interfaces/IServerVirtualServersTabProps.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import type { IUsingRow } from "../interfaces/IUsingRow.ts";

/** Texts of `pages.servers.virtualServers`. */
const USED = "pages.servers.virtualServers";

/**
 * The virtual servers that bundle tools of this server: what blocking it affects.
 * @param props The server the tab shows.
 * @returns The tab.
 */
export function ServerVirtualServersTab({ server }: IServerVirtualServersTabProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  const all = useAllVirtualServers();
  const rows: IUsingRow[] = (all.data ?? []).flatMap((virtualServer) => {
    const toolCount = virtualServer.tools.filter((tool) => tool.serverId === server.id).length;
    return toolCount === 0 ? [] : [{ virtualServer, toolCount }];
  });
  return (
    <ConsoleSection title={i18n.fixed(`${USED}.title`)} description={i18n.fixed(`${USED}.description`)}>
      {all.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.fixed(`${USED}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void all.refetch()}>
              {i18n.fixed("pages.servers.retry")}
            </Button>
          }
        >
          {i18n.fixed("pages.servers.loadFailedDescription")}
        </Alert>
      ) : (
        <DataTable
          columns={usingColumns(i18n, path)}
          rows={rows}
          getRowId={(row) => row.virtualServer.id}
          caption={i18n.t(`${USED}.caption`)}
          isLoading={all.isPending}
          emptyState={<Text tone="muted">{i18n.fixed(`${USED}.none`)}</Text>}
        />
      )}
    </ConsoleSection>
  );
}

/** The columns of the table: the virtual server and how many of its tools are this server's. */
function usingColumns(
  i18n: IConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
): IDataTableColumn<IUsingRow>[] {
  return [
    {
      id: "name",
      header: i18n.fixed(`${USED}.columnName`),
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
      header: i18n.fixed(`${USED}.columnTools`),
      cell: (row) => i18n.t("pages.servers.toolCount", { count: row.toolCount }),
    },
  ];
}
