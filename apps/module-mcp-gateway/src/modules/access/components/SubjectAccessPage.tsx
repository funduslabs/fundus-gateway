import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { KillSwitch, Server, Tool } from "@fundusstack/mcp-gateway-sdk";
import { useToolPermissionCheck } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  NavigationIcon,
  PageSection,
  Spinner,
  StatusIndicator,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink, useParams } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { isSubjectId } from "../../../services/isSubjectId.ts";
import type { Subject } from "../../../interfaces/Subject.ts";
import type { SubjectType } from "../../../interfaces/SubjectType.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { StopButton } from "../../../components/StopButton.tsx";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useSelectableTools } from "../../../hooks/useSelectableTools.ts";
import { accessDecisionOf } from "../services/accessDecision.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import { useAllPermissions } from "../../../hooks/useAllPermissions.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import { AccessBreadcrumb } from "./AccessBreadcrumb.tsx";
import { GrantsTable } from "../../../components/GrantsTable.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.access.subject`. */
const SUBJECT = "pages.access.subject";

/** Who opens a person's or team's access: whoever manages grants or stops people. */
const subjectAccessPermissions = [permissions.manageServers, stopPermission] as const;

/** The subject of the path, when its kind and id are valid. */
function subjectOf(type: string, id: string): Subject | undefined {
  const kinds: readonly SubjectType[] = ["user", "team", "service_account"];
  const kind = kinds.find((candidate) => candidate === type);
  return kind !== undefined && isSubjectId(id) ? { type: kind, id } : undefined;
}

/** `/mcp-gateway/access/subjects/$subjectType/$subjectId`. */
export function SubjectAccessRouteComponent() {
  const { subjectType = "", subjectId = "" } = useParams({ strict: false });
  return <SubjectAccessPage subjectType={subjectType} subjectId={subjectId} />;
}

/**
 * "What may this person or team do?": for a user or service account, every
 * approved tool with the gateway's decision for a call now and why, in one
 * sentence; for anyone, the grants they hold directly. A person is stopped
 * and released here too.
 */
export function SubjectAccessPage({
  subjectType,
  subjectId,
}: {
  readonly subjectType: string;
  readonly subjectId: string;
}) {
  const i18n = useI18n();
  const subject = subjectOf(subjectType, subjectId);
  const title = subject === undefined ? i18n.t(`${SUBJECT}.title`) : <PrincipalName principal={subject} />;
  return (
    <ConsolePage
      area={consoleAreas.access}
      anyPermission={subjectAccessPermissions}
      textKey="access"
      title={title}
      description={i18n.t(subject?.type === "team" ? `${SUBJECT}.teamDescription` : `${SUBJECT}.description`)}
      breadcrumb={<AccessBreadcrumb current={title} />}
      actions={subject === undefined ? undefined : <PersonStop subject={subject} />}
    >
      {subject === undefined ? <SubjectMissing /> : <SubjectAccess subject={subject} />}
    </ConsolePage>
  );
}

/** The kill switch of a person, for a user or service account. */
function PersonStop({ subject }: { readonly subject: Subject }) {
  const inEffect = useKillSwitchesInEffect({ person: [subject.id] });
  if (subject.type === "team") return null;
  return (
    <StopButton
      target={{ scope: "person", person: { type: subject.type, id: subject.id } }}
      inEffect={inEffect.data?.find((killSwitch) => killSwitch.scope === "person")}
    />
  );
}

function SubjectAccess({ subject }: { readonly subject: Subject }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const inEffect = useKillSwitchesInEffect();
  const personStop = inEffect.data?.find(
    (killSwitch) => killSwitch.scope === "person" && killSwitch.person?.id === subject.id,
  );
  const mayManage = granted.has(permissions.manageServers);
  return (
    <>
      {personStop === undefined ? null : (
        <Alert tone="danger" title={i18n.t(`${SUBJECT}.stoppedTitle`)}>
          {i18n.t("pages.access.decision.stoppedPerson", { reason: personStop.reason })}
        </Alert>
      )}
      {mayManage && subject.type !== "team" ? (
        <ToolDecisions subject={subject} killSwitches={inEffect.data} />
      ) : null}
      {mayManage ? <DirectGrants subject={subject} /> : null}
    </>
  );
}

/** An approved tool of an approved server, with its server. */
interface ToolRow {
  readonly tool: Tool;
  readonly server: Server;
}

/** Every approved tool with what the gateway decides for a call of the person now, and why. */
function ToolDecisions({
  subject,
  killSwitches,
}: {
  readonly subject: Subject;
  readonly killSwitches: readonly KillSwitch[] | undefined;
}) {
  const i18n = useI18n();
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  const rows: ToolRow[] = selectable.servers.flatMap(({ server, tools }) =>
    tools.filter((tool) => tool.status === "approved").map((tool) => ({ tool, server })),
  );
  return (
    <PageSection title={i18n.t(`${SUBJECT}.toolsTitle`)} description={i18n.t(`${SUBJECT}.toolsDescription`)}>
      {servers.isError || selectable.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${SUBJECT}.toolsFailedTitle`)}
          actions={
            <Button
              variant="secondary"
              onClick={() => {
                void servers.refetch();
                selectable.refetch();
              }}
            >
              {i18n.t("pages.access.retry")}
            </Button>
          }
        >
          {i18n.t("pages.access.loadFailedDescription")}
        </Alert>
      ) : (
        <DataTable
          columns={decisionColumns(i18n, subject, killSwitches)}
          rows={rows}
          getRowId={(row) => row.tool.id}
          caption={i18n.t(`${SUBJECT}.toolsTitle`)}
          isLoading={servers.isPending || selectable.isPending}
          emptyState={<Text tone="muted">{i18n.t(`${SUBJECT}.noTools`)}</Text>}
        />
      )}
    </PageSection>
  );
}

function decisionColumns(
  i18n: ConsoleI18n,
  subject: Subject,
  killSwitches: readonly KillSwitch[] | undefined,
): IDataTableColumn<ToolRow>[] {
  return [
    {
      id: "tool",
      header: i18n.t(`${SUBJECT}.columnTool`),
      cell: (row) => <Code>{row.tool.exposedName}</Code>,
    },
    { id: "server", header: i18n.t(`${SUBJECT}.columnServer`), cell: (row) => row.server.name },
    {
      id: "decision",
      header: i18n.t(`${SUBJECT}.columnDecision`),
      cell: (row) => <ToolDecision row={row} subject={subject} killSwitches={killSwitches} />,
    },
  ];
}

/** The gateway's decision for one tool, in one sentence. */
function ToolDecision({
  row,
  subject,
  killSwitches,
}: {
  readonly row: ToolRow;
  readonly subject: Subject;
  readonly killSwitches: readonly KillSwitch[] | undefined;
}) {
  const i18n = useI18n();
  const check = useToolPermissionCheck(row.tool.id, {
    type: subject.type === "service_account" ? "service_account" : "user",
    id: subject.id,
  });
  if (check.isError) return <Text tone="muted">{i18n.t(`${SUBJECT}.checkFailed`)}</Text>;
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

/** The grants the subject holds directly; grants through teams count in the decisions but are not listed. */
function DirectGrants({ subject }: { readonly subject: Subject }) {
  const i18n = useI18n();
  const grants = useAllPermissions({ subject: [subject.id] });
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  return (
    <PageSection
      title={i18n.t(`${SUBJECT}.grantsTitle`)}
      description={i18n.t(`${SUBJECT}.grantsDescription`)}
    >
      {grants.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t("pages.access.server.grantsFailedTitle")}
          actions={
            <Button variant="secondary" onClick={() => void grants.refetch()}>
              {i18n.t("pages.access.retry")}
            </Button>
          }
        >
          {i18n.t("pages.access.loadFailedDescription")}
        </Alert>
      ) : (
        <GrantsTable
          grants={grants.data ?? []}
          caption={i18n.t(`${SUBJECT}.grantsTitle`)}
          tools={selectable.servers.flatMap(({ tools }) => tools)}
          servers={servers.data ?? []}
          isLoading={grants.isPending}
          empty={i18n.t(`${SUBJECT}.noGrants`)}
        />
      )}
    </PageSection>
  );
}

function SubjectMissing() {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <EmptyState
      icon={<NavigationIcon name="user" />}
      title={i18n.t(`${SUBJECT}.notFoundTitle`)}
      description={i18n.t(`${SUBJECT}.notFoundDescription`)}
      actions={
        <Button asChild variant="secondary">
          <RouterLink to={path(consoleAreas.access)}>{i18n.t("pages.access.back")}</RouterLink>
        </Button>
      }
    />
  );
}
