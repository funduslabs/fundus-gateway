import type { IStoppedOverview } from "@fundusstack/gateway-sdk";
import { DataTable, type IDataTableColumn, Link, Text } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import { STOPPED } from "../constants/STOPPED.ts";

/**
 * The blocked servers, or nothing where the viewer may not read them.
 * @param props The blocked servers, and whether each links to its page.
 * @returns The part of the card.
 */
export function StoppedCardBlocked({
  blocked,
  canLinkServers,
}: {
  readonly blocked: IStoppedOverview["blockedServers"];
  readonly canLinkServers: boolean;
}): ReactElement | null {
  const i18n = useI18n();
  const path = useConsolePath();
  if (blocked === null) return null;
  if (blocked.count === 0) return <Text>{i18n.fixed(`${STOPPED}.blockedNone`)}</Text>;
  return (
    <>
      <Text weight="medium">{i18n.t(`${STOPPED}.blocked`, { count: blocked.count })}</Text>
      <DataTable
        columns={blockedColumns(
          i18n,
          canLinkServers ? (serverId) => path(consoleAreas.servers, serverId) : undefined,
        )}
        rows={[...blocked.latest]}
        getRowId={(row) => row.serverId}
        caption={i18n.t(`${STOPPED}.blockedList`)}
      />
    </>
  );
}

/** The blocked servers, each linking to its page when `pathOf` is given. */
function blockedColumns(
  i18n: IConsoleI18n,
  pathOf: ((serverId: string) => string) | undefined,
): IDataTableColumn<NonNullable<IStoppedOverview["blockedServers"]>["latest"][number]>[] {
  return [
    {
      id: "server",
      header: i18n.fixed(`${OVERVIEW}.columnServer`),
      cell: (row) =>
        pathOf === undefined ? (
          row.serverName
        ) : (
          <Link asChild>
            <RouterLink to={pathOf(row.serverId)}>{row.serverName}</RouterLink>
          </Link>
        ),
    },
  ];
}
