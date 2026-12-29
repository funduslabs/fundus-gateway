import type { IServer } from "@fundusstack/gateway-sdk";
import { Code, type IDataTableColumn, Link, Text } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { ServerStatus } from "../../../components/ServerStatus.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import type { useConsolePath } from "../../../hooks/useConsolePath.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { ToolCount } from "../components/ToolCount.tsx";

/** Texts of `pages.servers`. */
const LIST = "pages.servers";

/**
 * The columns of the list: name and prefix, status, owner, tools, last discovery.
 * @param i18n The texts of the console.
 * @param path The paths of the console.
 * @returns The columns.
 */
export function serverListColumns(
  i18n: IConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
): IDataTableColumn<IServer>[] {
  return [
    {
      id: "name",
      header: i18n.fixed(`${LIST}.columnName`),
      cell: (row) => (
        <>
          <Link asChild>
            <RouterLink to={path(consoleAreas.servers, row.id)}>{row.name}</RouterLink>
          </Link>{" "}
          <Code>{row.prefix}</Code>
        </>
      ),
    },
    {
      id: "status",
      header: i18n.fixed(`${LIST}.columnStatus`),
      cell: (row) => <ServerStatus status={row.status} />,
    },
    {
      id: "owner",
      header: i18n.fixed(`${LIST}.columnOwner`),
      cell: (row) => <PrincipalName principal={row.owner} />,
    },
    { id: "tools", header: i18n.fixed(`${LIST}.columnTools`), cell: (row) => <ToolCount server={row} /> },
    {
      id: "discoveredAt",
      header: i18n.fixed(`${LIST}.columnDiscovered`),
      cell: (row) =>
        row.discoveredAt === null ? (
          <Text tone="muted">{i18n.fixed(`${LIST}.notDiscovered`)}</Text>
        ) : (
          <time dateTime={row.discoveredAt}>{i18n.formatRelativeTime(row.discoveredAt)}</time>
        ),
    },
  ];
}
