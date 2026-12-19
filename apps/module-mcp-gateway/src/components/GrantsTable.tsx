import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IPermission } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import { Code, DataTable, type IDataTableColumn, Link, StatusIndicator, Text } from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../constants/consoleAreas.ts";
import { useConsolePath } from "../hooks/useConsolePath.ts";
import { useI18n } from "../hooks/useI18n.ts";
import type { ConsoleI18n } from "../interfaces/ConsoleI18n.ts";
import type { IGrantsTableProps } from "../interfaces/IGrantsTableProps.ts";
import { PrincipalName } from "./PrincipalName.tsx";
import { RevokeGrant } from "./RevokeGrant.tsx";

/** Texts of `pages.access.grants`. */
const GRANTS = "pages.access.grants";

/**
 * Grants with who holds them, what and on what, since when, and revoke for people who manage servers.
 * @param props The grants, the tools and servers they name, and the table's texts.
 * @returns The table of grants.
 */
export function GrantsTable({
  grants,
  caption,
  tools,
  servers,
  isLoading = false,
  empty,
}: IGrantsTableProps) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const mayManage = granted.has(PERMISSIONS.manageServers);
  return (
    <DataTable
      columns={grantColumns({ i18n, path, tools, servers, mayManage })}
      rows={[...grants]}
      getRowId={(row) => row.id}
      caption={caption}
      isLoading={isLoading}
      emptyState={<Text tone="muted">{empty}</Text>}
    />
  );
}

/** What the columns of the table are built from. */
interface IGrantColumnsArgs {
  /** The texts. */
  readonly i18n: ConsoleI18n;
  /** Builds the console's paths. */
  readonly path: ReturnType<typeof useConsolePath>;
  /** The tools the grants may name. */
  readonly tools: IGrantsTableProps["tools"];
  /** The servers the grants are on, for a column of their own. */
  readonly servers: IGrantsTableProps["servers"];
  /** Whether the session may revoke grants. */
  readonly mayManage: boolean;
}

/** The columns of the table, with the server and revoke columns only where they apply. */
function grantColumns(args: IGrantColumnsArgs): IDataTableColumn<IPermission>[] {
  const { i18n, servers, mayManage } = args;
  const toolName = (id: string) => args.tools.find((tool) => tool.id === id)?.exposedName ?? id;
  return [
    subjectColumn(i18n),
    ...(servers === undefined ? [] : [serverColumn(args, servers)]),
    onColumn(i18n, toolName),
    sinceColumn(i18n),
    ...(mayManage
      ? [
          {
            id: "actions",
            header: i18n.t(`${GRANTS}.columnActions`),
            cell: (row: IPermission) => (
              <RevokeGrant grant={row} toolName={row.toolId && toolName(row.toolId)} />
            ),
          },
        ]
      : []),
  ];
}

/** Who holds the grant. */
function subjectColumn(i18n: ConsoleI18n): IDataTableColumn<IPermission> {
  return {
    id: "subject",
    header: i18n.t(`${GRANTS}.columnSubject`),
    cell: (row) => (
      <>
        <PrincipalName principal={row.subject} />
        {row.subject.type === "team" && row.subject.includeSubteams === true ? (
          <Text tone="muted"> {i18n.t(`${GRANTS}.withSubteams`)}</Text>
        ) : null}
      </>
    ),
  };
}

/** The grant's server, linking to who has access to it. */
function serverColumn(
  { i18n, path }: IGrantColumnsArgs,
  servers: NonNullable<IGrantsTableProps["servers"]>,
): IDataTableColumn<IPermission> {
  return {
    id: "server",
    header: i18n.t(`${GRANTS}.columnServer`),
    cell: (row: IPermission) => (
      <Link asChild>
        <RouterLink to={path(consoleAreas.access, "servers", row.serverId)}>
          {servers.find((server) => server.id === row.serverId)?.name ?? row.serverId}
        </RouterLink>
      </Link>
    ),
  };
}

/** What the grant is on: the whole server or one tool. */
function onColumn(i18n: ConsoleI18n, toolName: (id: string) => string): IDataTableColumn<IPermission> {
  return {
    id: "on",
    header: i18n.t(`${GRANTS}.columnOn`),
    cell: (row) =>
      row.toolId === null ? (
        i18n.t(`${GRANTS}.wholeServer`, { access: i18n.t(`pages.access.accessKind.${row.access}`) })
      ) : (
        <Code>{toolName(row.toolId)}</Code>
      ),
  };
}

/** Since when the grant holds, or that it is being revoked. */
function sinceColumn(i18n: ConsoleI18n): IDataTableColumn<IPermission> {
  return {
    id: "createdAt",
    header: i18n.t(`${GRANTS}.columnSince`),
    cell: (row) =>
      row.status === "revoking" ? (
        <StatusIndicator tone="warning">{i18n.t(`${GRANTS}.revoking`)}</StatusIndicator>
      ) : (
        <time dateTime={row.createdAt}>{i18n.formatRelativeTime(row.createdAt)}</time>
      ),
  };
}
