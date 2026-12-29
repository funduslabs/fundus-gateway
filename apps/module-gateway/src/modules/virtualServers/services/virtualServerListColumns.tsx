import type { IVirtualServer } from "@fundusstack/gateway-sdk";
import { Badge, Code, type IDataTableColumn, Link, Text } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import type { useConsolePath } from "../../../hooks/useConsolePath.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";

/** Texts of `pages.virtualServers`. */
const LIST = "pages.virtualServers";

/**
 * The columns of the list: name and URL name, tools, servers, last change.
 * @param i18n The console's texts.
 * @param path Builds the console's paths.
 * @param serverName The name of a server by id; `undefined` when it is gone.
 * @returns The columns.
 */
export function virtualServerListColumns(
  i18n: IConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
  serverName: (id: string) => string | undefined,
): IDataTableColumn<IVirtualServer>[] {
  return [
    {
      id: "name",
      header: i18n.fixed(`${LIST}.columnName`),
      cell: (row) => (
        <>
          <Link asChild>
            <RouterLink to={path(consoleAreas.virtualServers, row.id)}>{row.name}</RouterLink>
          </Link>{" "}
          <Code>{row.slug}</Code>
        </>
      ),
    },
    toolsColumn(i18n),
    serversColumn(i18n, serverName),
    {
      id: "updatedAt",
      header: i18n.fixed(`${LIST}.columnUpdated`),
      cell: (row) => <time dateTime={row.updatedAt}>{i18n.formatRelativeTime(row.updatedAt)}</time>,
    },
  ];
}

/** How many tools, and how many of them are unavailable. */
function toolsColumn(i18n: IConsoleI18n): IDataTableColumn<IVirtualServer> {
  return {
    id: "tools",
    header: i18n.fixed(`${LIST}.columnTools`),
    cell: (row) => {
      const unavailable = row.tools.filter((tool) => !tool.isAvailable).length;
      return (
        <>
          {i18n.t(`${LIST}.toolCount`, { count: row.tools.length })}
          {unavailable === 0 ? null : (
            <>
              {" "}
              <Badge tone="warning">{i18n.t(`${LIST}.unavailableCount`, { count: unavailable })}</Badge>
            </>
          )}
        </>
      );
    },
  };
}

/** The servers of the tools, by name. */
function serversColumn(
  i18n: IConsoleI18n,
  serverName: (id: string) => string | undefined,
): IDataTableColumn<IVirtualServer> {
  return {
    id: "servers",
    header: i18n.fixed(`${LIST}.columnServers`),
    cell: (row) => {
      const names = [...new Set(row.tools.map((tool) => tool.serverId))].map(
        (id) => serverName(id) ?? i18n.t(`${LIST}.status.serverRemoved`),
      );
      return names.length === 0 ? (
        <Text tone="muted">{i18n.fixed(`${LIST}.noServers`)}</Text>
      ) : (
        names.join(", ")
      );
    },
  };
}
