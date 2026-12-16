import type { Approval, Server } from "@fundusstack/mcp-gateway-sdk";
import { useApprovals } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Button,
  Code,
  Link,
  PageSection,
  Spinner,
  Text,
  Timeline,
  type ITimelineItem,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { PAGE_SIZE } from "../../../services/readAll.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllServerTools } from "../../../hooks/useServerDirectory.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.servers.activity`. */
const ACTIVITY = "pages.servers.activity";

/**
 * What happened to the server and its tools' definitions, newest first:
 * each approval request (the registration, a new URL, a changed
 * definition) with who asked and why, its decisions and how it closed.
 * The audit log of calls is in Audit.
 */
export function ServerActivityTab({ server }: { readonly server: Server }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const tools = useAllServerTools(server.id);
  const subjects = [server.id, ...(tools.data ?? []).map((tool) => tool.id)];
  const approvals = useApprovals({ filter: { subject: subjects }, sort: "-createdAt", pageSize: PAGE_SIZE });
  if (approvals.isError) {
    return (
      <Alert
        tone="danger"
        role="alert"
        title={i18n.t(`${ACTIVITY}.loadFailedTitle`)}
        actions={
          <Button variant="secondary" onClick={() => void approvals.refetch()}>
            {i18n.t("pages.servers.retry")}
          </Button>
        }
      >
        {i18n.t("pages.servers.loadFailedDescription")}
      </Alert>
    );
  }
  if (approvals.data === undefined || tools.isPending)
    return <Spinner label={i18n.t(`${ACTIVITY}.loading`)} />;
  const items = approvals.data.items.flatMap((approval) => entriesOf(approval));
  return (
    <PageSection title={i18n.t(`${ACTIVITY}.title`)} description={i18n.t(`${ACTIVITY}.description`)}>
      {items.length === 0 ? (
        <Text tone="muted">{i18n.t(`${ACTIVITY}.none`)}</Text>
      ) : (
        <Timeline
          items={items.toSorted((left, right) => (right.dateTime ?? "").localeCompare(left.dateTime ?? ""))}
        />
      )}
      <Link asChild>
        <RouterLink to={path(consoleAreas.audit)}>{i18n.t(`${ACTIVITY}.auditLink`)}</RouterLink>
      </Link>
    </PageSection>
  );

  /** The entries of one request: opened, each decision, and a withdrawal or expiry. */
  function entriesOf(approval: Approval): ITimelineItem[] {
    const subject =
      "tool" in approval.snapshot ? <Code>{approval.snapshot.tool.exposedName}</Code> : server.name;
    const opened: ITimelineItem = {
      id: `${approval.id}-opened`,
      title: (
        <>
          {i18n.t(`${ACTIVITY}.opened.${approval.subjectType}`)} {subject}
        </>
      ),
      description: (
        <>
          <PrincipalName principal={approval.requester} />: {approval.reason}
        </>
      ),
      dateTime: approval.createdAt,
      time: i18n.formatRelativeTime(approval.createdAt),
      tone: "neutral",
    };
    const decisions = approval.decisions.map((decision, index): ITimelineItem => ({
      id: `${approval.id}-decision-${index}`,
      title: (
        <>
          {i18n.t(`${ACTIVITY}.decided.${decision.outcome}`)} {subject}
        </>
      ),
      description: (
        <>
          <PrincipalName principal={decision.approver} />
          {decision.reason === null ? null : <>: {decision.reason}</>}
        </>
      ),
      dateTime: decision.decidedAt,
      time: i18n.formatRelativeTime(decision.decidedAt),
      tone: decision.outcome === "approved" ? "success" : "danger",
    }));
    const closed: ITimelineItem[] =
      (approval.status === "withdrawn" || approval.status === "expired") && approval.closedAt !== null
        ? [
            {
              id: `${approval.id}-closed`,
              title: (
                <>
                  {i18n.t(`${ACTIVITY}.closed.${approval.status}`)} {subject}
                </>
              ),
              description: approval.withdrawalReason ?? undefined,
              dateTime: approval.closedAt,
              time: i18n.formatRelativeTime(approval.closedAt),
              tone: "warning",
            },
          ]
        : [];
    return [opened, ...decisions, ...closed];
  }
}
