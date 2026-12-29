import {
  Code,
  DataTable,
  type IDataTableColumn,
  StatusIndicator,
  Text,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { CATALOG_TOOL_TONES } from "../constants/CATALOG_TOOL_TONES.ts";
import type { ICatalogTool } from "../interfaces/ICatalogTool.ts";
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
export function CatalogToolsTable({ tools }: ICatalogToolsTableProps): ReactElement {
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
function toolColumns(i18n: IConsoleI18n): IDataTableColumn<ICatalogTool>[] {
  return [
    {
      id: "tool",
      header: i18n.fixed(`${DETAIL}.columnTool`),
      cell: (row) => (
        <>
          {row.title ?? row.name} <Code>{row.exposedName}</Code>
        </>
      ),
    },
    {
      id: "description",
      header: i18n.fixed(`${DETAIL}.columnDescription`),
      cell: (row) => <ProseCell>{catalogDescriptionOf(row, i18n.language)}</ProseCell>,
    },
    { id: "server", header: i18n.fixed(`${DETAIL}.columnServer`), cell: (row) => row.serverName },
    {
      id: "state",
      header: i18n.fixed(`${DETAIL}.columnState`),
      cell: (row) => (
        <ProseCell>
          <ToolState tool={row} />
        </ProseCell>
      ),
    },
  ];
}

/** Whether the person can use a tool and, if not, what to do. */
function ToolState({ tool }: { readonly tool: ICatalogTool }) {
  const i18n = useI18n();
  const state = catalogToolStateOf(tool);
  return (
    <>
      <StatusIndicator tone={CATALOG_TOOL_TONES[state]}>
        {i18n.fixed(`${DETAIL}.state.${state}`)}
      </StatusIndicator>
      {state === "ready" ? null : (
        <Text tone="muted">{i18n.t(`${DETAIL}.nextStep.${state}`, { name: tool.serverName })}</Text>
      )}
    </>
  );
}
