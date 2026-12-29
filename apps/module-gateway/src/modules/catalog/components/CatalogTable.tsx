import type { ICatalogVirtualServer } from "@fundusstack/gateway-sdk";
import {
  Badge,
  Button,
  DataTable,
  type IDataTableColumn,
  Link,
  Text,
} from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { ICatalogTableProps } from "../interfaces/ICatalogTableProps.ts";
import { catalogToolsInOrder } from "../services/catalogToolsInOrder.ts";
import { serversToConnectOf } from "../services/serversToConnectOf.ts";

/** Texts of `pages.catalog`. */
const LIST = "pages.catalog";

/**
 * The table of the catalog: virtual server, tools, your account, connect a client.
 * @param props The virtual servers of a page of the catalog.
 * @returns The table.
 */
export function CatalogTable({ rows, isLoading }: ICatalogTableProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <DataTable
      columns={listColumns(i18n, path)}
      rows={rows}
      getRowId={(row) => row.id}
      caption={i18n.t(`${LIST}.title`)}
      isLoading={isLoading}
      emptyState={<Text tone="muted">{i18n.fixed(`${LIST}.noResults`)}</Text>}
    />
  );
}

/** The columns of the list: virtual server, tools, your account, connect a client. */
function listColumns(
  i18n: IConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
): IDataTableColumn<ICatalogVirtualServer>[] {
  return [
    {
      id: "name",
      header: i18n.fixed(`${LIST}.columnName`),
      cell: (row) => (
        <ProseCell>
          <Link asChild>
            <RouterLink to={path(consoleAreas.catalog, row.id)}>{row.name}</RouterLink>
          </Link>
          {row.description === "" ? null : <Text tone="muted">{row.description}</Text>}
        </ProseCell>
      ),
    },
    { id: "tools", header: i18n.fixed(`${LIST}.columnTools`), cell: (row) => <Tools virtualServer={row} /> },
    {
      id: "account",
      header: i18n.fixed(`${LIST}.columnAccount`),
      cell: (row) => <Account virtualServer={row} />,
    },
    {
      id: "setup",
      header: i18n.fixed(`${LIST}.columnSetup`),
      cell: (row) => (
        <Button asChild variant="secondary">
          <RouterLink
            to={path(consoleAreas.catalog, row.id)}
            aria-label={i18n.t(`${LIST}.setUpNamed`, { name: row.name })}
          >
            {i18n.fixed(`${LIST}.setUp`)}
          </RouterLink>
        </Button>
      ),
    },
  ];
}

/** The tools of a virtual server, with how many the person cannot use. */
function Tools({ virtualServer }: { readonly virtualServer: ICatalogVirtualServer }) {
  const i18n = useI18n();
  const usable = virtualServer.tools.filter((tool) => tool.isUsable).length;
  return (
    <>
      {catalogToolsInOrder(virtualServer.tools)
        .map((tool) => tool.title ?? tool.name)
        .join(", ")}
      {usable === virtualServer.tools.length ? null : (
        <>
          {" "}
          <Badge tone="neutral">
            {i18n.t(`${LIST}.notUsableCount`, { count: virtualServer.tools.length - usable })}
          </Badge>
        </>
      )}
    </>
  );
}

/** Whether the person's accounts are connected, or which are missing. */
function Account({ virtualServer }: { readonly virtualServer: ICatalogVirtualServer }) {
  const i18n = useI18n();
  const servers = serversToConnectOf(virtualServer);
  return servers.length === 0 ? (
    <Text tone="muted">{i18n.fixed(`${LIST}.accountReady`)}</Text>
  ) : (
    <Badge tone="warning">
      {i18n.t(`${LIST}.accountMissing`, {
        names: servers.map((server) => server.serverName).join(", "),
      })}
    </Badge>
  );
}
