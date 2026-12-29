import {
  Code,
  DataTable,
  type IDataTableColumn,
  StatusIndicator,
  Text,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { StopButton } from "../../../components/StopButton.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IServerToolRow } from "../interfaces/IServerToolRow.ts";
import type { IServerToolsSectionProps } from "../interfaces/IServerToolsSectionProps.ts";
import { AccessLoadFailed } from "./AccessLoadFailed.tsx";

/** Texts of `pages.access.server`. */
const SERVER = "pages.access.server";

/**
 * The tools of a server, each with its status or the kill switch that
 * stops it, and its own kill switch.
 * @param props The query of the server's tools and the kill switches in effect.
 * @returns The section.
 */
export function ServerToolsSection({ tools, killSwitches }: IServerToolsSectionProps): ReactElement {
  const i18n = useI18n();
  const rows = (tools.data ?? []).map((tool) => ({
    tool,
    stop: killSwitches?.find((killSwitch) => killSwitch.toolId === tool.id),
  }));
  return (
    <ConsoleSection
      title={i18n.fixed(`${SERVER}.toolsTitle`)}
      description={i18n.fixed(`${SERVER}.toolsDescription`)}
    >
      {tools.isError ? (
        <AccessLoadFailed
          title={i18n.fixed("pages.servers.tools.loadFailedTitle")}
          onRetry={() => void tools.refetch()}
        />
      ) : (
        <DataTable
          columns={toolColumns(i18n)}
          rows={rows}
          getRowId={(row) => row.tool.id}
          caption={i18n.t(`${SERVER}.toolsTitle`)}
          isLoading={tools.isPending}
          emptyState={<Text tone="muted">{i18n.fixed(`${SERVER}.noTools`)}</Text>}
        />
      )}
    </ConsoleSection>
  );
}

/** The columns of the tools: name, status or kill switch, actions. */
function toolColumns(i18n: IConsoleI18n): IDataTableColumn<IServerToolRow>[] {
  return [
    {
      id: "name",
      header: i18n.fixed(`${SERVER}.columnTool`),
      cell: (row) => <Code>{row.tool.exposedName}</Code>,
    },
    {
      id: "status",
      header: i18n.fixed(`${SERVER}.columnStatus`),
      cell: (row) =>
        row.stop !== undefined ? (
          <ProseCell>
            <StatusIndicator tone="danger">
              {i18n.t("pages.access.decision.stoppedTool", { reason: row.stop.reason })}
            </StatusIndicator>
          </ProseCell>
        ) : (
          <StatusIndicator tone={row.tool.status === "approved" ? "success" : "warning"}>
            {i18n.fixed(`pages.servers.tools.status.${row.tool.status}`)}
          </StatusIndicator>
        ),
    },
    {
      id: "actions",
      header: i18n.fixed(`${SERVER}.columnActions`),
      cell: (row) =>
        row.tool.status === "approved" || row.stop !== undefined ? (
          <StopButton
            target={{ scope: "tool", toolId: row.tool.id, name: row.tool.exposedName }}
            inEffect={row.stop}
          />
        ) : null,
    },
  ];
}
