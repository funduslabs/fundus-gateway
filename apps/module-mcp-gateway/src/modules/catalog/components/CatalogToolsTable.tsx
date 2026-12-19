import { Code, DataTable, type IDataTableColumn, StatusIndicator, Text } from "@fundusstack/ui";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { catalogToolTones } from "../constants/catalogToolTones.ts";
import type { CatalogTool } from "../interfaces/CatalogTool.ts";
import type { ICatalogToolsTableProps } from "../interfaces/ICatalogToolsTableProps.ts";
import { catalogDescriptionOf } from "../services/catalogDescriptionOf.ts";
import { catalogToolStateOf } from "../services/catalogToolStateOf.ts";

/** Texts of `pages.catalog.detail`. */
const DETAIL = "pages.catalog.detail";

/**
 * The tools of a virtual server of the catalog, with whether the person can use each.
 * @param props The tools of a virtual server of the catalog.
 * @returns The table.
 */
export function CatalogToolsTable({ tools }: ICatalogToolsTableProps) {
  const i18n = useI18n();
  return (
    <DataTable
      columns={toolColumns(i18n)}
      rows={tools}
      getRowId={(row) => row.toolId}
      caption={i18n.t(`${DETAIL}.toolsTitle`)}
    />
  );
}

/** The columns of the tools: tool, description, server, whether the person can use it. */
function toolColumns(i18n: IConsoleI18n): IDataTableColumn<CatalogTool>[] {
  return [
    {
      id: "tool",
      header: i18n.t(`${DETAIL}.columnTool`),
      cell: (row) => (
        <>
          {row.title ?? row.name} <Code>{row.exposedName}</Code>
        </>
      ),
    },
    {
      id: "description",
      header: i18n.t(`${DETAIL}.columnDescription`),
      cell: (row) => catalogDescriptionOf(row, i18n.language),
    },
    { id: "server", header: i18n.t(`${DETAIL}.columnServer`), cell: (row) => row.serverName },
    { id: "state", header: i18n.t(`${DETAIL}.columnState`), cell: (row) => <ToolState tool={row} /> },
  ];
}

/** Whether the person can use a tool and, if not, what to do. */
function ToolState({ tool }: { readonly tool: CatalogTool }) {
  const i18n = useI18n();
  const state = catalogToolStateOf(tool);
  return (
    <>
      <StatusIndicator tone={catalogToolTones[state]}>{i18n.t(`${DETAIL}.state.${state}`)}</StatusIndicator>
      {state === "ready" ? null : (
        <Text tone="muted">{i18n.t(`${DETAIL}.nextStep.${state}`, { name: tool.serverName })}</Text>
      )}
    </>
  );
}
