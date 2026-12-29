import { Code, type IDataTableColumn, StatusIndicator } from "@fundusstack/module-sdk/components";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IToolRow } from "../interfaces/IToolRow.ts";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/**
 * The columns of the tools table: names, server and whether clients see the tool.
 * @param i18n The console's texts.
 * @returns The columns.
 */
export function virtualServerToolColumns(i18n: IConsoleI18n): IDataTableColumn<IToolRow>[] {
  return [
    {
      id: "exposedName",
      header: i18n.fixed(`${DETAIL}.columnExposedName`),
      cell: (row) => <Code>{row.tool.exposedName}</Code>,
    },
    { id: "name", header: i18n.fixed(`${DETAIL}.columnTool`), cell: (row) => row.tool.name },
    { id: "server", header: i18n.fixed(`${DETAIL}.columnServer`), cell: (row) => row.serverName },
    {
      id: "status",
      header: i18n.fixed(`${DETAIL}.columnStatus`),
      cell: (row) =>
        row.unavailable !== undefined ? (
          <StatusIndicator tone="danger">{row.unavailable}</StatusIndicator>
        ) : row.isUnknown ? (
          <StatusIndicator tone="warning">
            {i18n.fixed("pages.virtualServers.status.unknown")}
          </StatusIndicator>
        ) : (
          <StatusIndicator tone="success">
            {i18n.fixed("pages.virtualServers.status.available")}
          </StatusIndicator>
        ),
    },
  ];
}
