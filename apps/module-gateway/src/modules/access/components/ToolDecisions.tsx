import type { IKillSwitch } from "@fundusstack/gateway-sdk";
import { useToolPermissionCheck } from "@fundusstack/gateway-sdk/react";
import {
  Code,
  DataTable,
  type IDataTableColumn,
  Spinner,
  StatusIndicator,
  Text,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useSelectableTools } from "../../../hooks/useSelectableTools.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { ISubject } from "../../../interfaces/ISubject.ts";
import type { IToolDecisionRow } from "../interfaces/IToolDecisionRow.ts";
import type { IToolDecisionsProps } from "../interfaces/IToolDecisionsProps.ts";
import { accessDecisionOf } from "../services/accessDecisionOf.ts";
import { AccessLoadFailed } from "./AccessLoadFailed.tsx";

/** Texts of `pages.access.subject`. */
const SUBJECT = "pages.access.subject";

/**
 * Every approved tool with what the gateway decides for a call of the
 * person now, and why.
 * @param props The person and the kill switches in effect.
 * @returns The section.
 */
export function ToolDecisions({ subject, killSwitches }: IToolDecisionsProps): ReactElement {
  const i18n = useI18n();
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  const rows: IToolDecisionRow[] = selectable.servers.flatMap(({ server, tools }) =>
    tools.filter((tool) => tool.status === "approved").map((tool) => ({ tool, server })),
  );
  const retry = () => {
    void servers.refetch();
    selectable.refetch();
  };
  return (
    <ConsoleSection
      title={i18n.fixed(`${SUBJECT}.toolsTitle`)}
      description={i18n.fixed(`${SUBJECT}.toolsDescription`)}
    >
      {servers.isError || selectable.isError ? (
        <AccessLoadFailed title={i18n.fixed(`${SUBJECT}.toolsFailedTitle`)} onRetry={retry} />
      ) : (
        <DataTable
          columns={decisionColumns(i18n, subject, killSwitches)}
          rows={rows}
          getRowId={(row) => row.tool.id}
          caption={i18n.t(`${SUBJECT}.toolsTitle`)}
          isLoading={servers.isPending || selectable.isPending}
          emptyState={<Text tone="muted">{i18n.fixed(`${SUBJECT}.noTools`)}</Text>}
        />
      )}
    </ConsoleSection>
  );
}

/** The columns of the decisions: tool, server, decision. */
function decisionColumns(
  i18n: IConsoleI18n,
  subject: ISubject,
  killSwitches: readonly IKillSwitch[] | undefined,
): IDataTableColumn<IToolDecisionRow>[] {
  return [
    {
      id: "tool",
      header: i18n.fixed(`${SUBJECT}.columnTool`),
      cell: (row) => <Code>{row.tool.exposedName}</Code>,
    },
    { id: "server", header: i18n.fixed(`${SUBJECT}.columnServer`), cell: (row) => row.server.name },
    {
      id: "decision",
      header: i18n.fixed(`${SUBJECT}.columnDecision`),
      cell: (row) => (
        <ProseCell>
          <ToolDecision row={row} subject={subject} killSwitches={killSwitches} />
        </ProseCell>
      ),
    },
  ];
}

/** The gateway's decision for one tool, in one sentence. */
function ToolDecision({
  row,
  subject,
  killSwitches,
}: {
  readonly row: IToolDecisionRow;
  readonly subject: ISubject;
  readonly killSwitches: readonly IKillSwitch[] | undefined;
}) {
  const i18n = useI18n();
  const check = useToolPermissionCheck(row.tool.id, {
    type: subject.type === "service_account" ? "service_account" : "user",
    id: subject.id,
  });
  if (check.isError) return <Text tone="muted">{i18n.fixed(`${SUBJECT}.checkFailed`)}</Text>;
  if (check.data === undefined) return <Spinner label={i18n.t(`${SUBJECT}.checking`)} />;
  const decision = accessDecisionOf(check.data, {
    tool: row.tool,
    server: row.server,
    killSwitches: killSwitches?.filter(
      (killSwitch) =>
        killSwitch.person?.id === subject.id ||
        killSwitch.toolId === row.tool.id ||
        (killSwitch.scope === "server" && killSwitch.serverId === row.server.id),
    ),
  });
  return (
    <StatusIndicator tone={decision.tone}>
      {i18n.t(`pages.access.decision.${decision.key}`, decision.values)}
    </StatusIndicator>
  );
}
