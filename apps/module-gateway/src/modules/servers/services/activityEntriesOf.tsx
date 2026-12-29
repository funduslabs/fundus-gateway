import type { IApproval, IServer } from "@fundusstack/gateway-sdk";
import { Code, type ITimelineItem } from "@fundusstack/module-sdk/components";
import type { ReactNode } from "react";
import { approvalReasonOf } from "../../../services/approvalReasonOf.ts";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";

/** Texts of `pages.servers.activity`. */
const ACTIVITY = "pages.servers.activity";

/**
 * The entries of one request: opened, each decision, and a withdrawal or expiry.
 * @param i18n The texts of the console.
 * @param server The server whose activity is shown.
 * @param approval The approval request of the server or of one of its tools.
 * @returns The entries of the timeline.
 */
export function activityEntriesOf(i18n: IConsoleI18n, server: IServer, approval: IApproval): ITimelineItem[] {
  const subject =
    "tool" in approval.snapshot ? <Code>{approval.snapshot.tool.exposedName}</Code> : server.name;
  return [
    openedOf(i18n, approval, subject),
    ...decisionsOf(i18n, approval, subject),
    ...closedOf(i18n, approval, subject),
  ];
}

/** The entry of the opened request, with who asked and why. */
function openedOf(i18n: IConsoleI18n, approval: IApproval, subject: ReactNode): ITimelineItem {
  return {
    id: `${approval.id}-opened`,
    title: (
      <>
        {i18n.fixed(`${ACTIVITY}.opened.${approval.subjectType}`)} {subject}
      </>
    ),
    description: (
      <>
        <PrincipalName principal={approval.requester} />
        {i18n.fixed(`${ACTIVITY}.reasonSeparator`)}
        {approvalReasonOf(i18n, approval.reason)}
      </>
    ),
    dateTime: approval.createdAt,
    time: i18n.formatRelativeTime(approval.createdAt),
    tone: "neutral",
  };
}

/** The entries of the request's decisions, with who decided and why. */
function decisionsOf(i18n: IConsoleI18n, approval: IApproval, subject: ReactNode): ITimelineItem[] {
  return approval.decisions.map((decision, index): ITimelineItem => ({
    id: `${approval.id}-decision-${index}`,
    title: (
      <>
        {i18n.fixed(`${ACTIVITY}.decided.${decision.outcome}`)} {subject}
      </>
    ),
    description: (
      <>
        <PrincipalName principal={decision.approver} />
        {decision.reason === null ? null : (
          <>
            {i18n.fixed(`${ACTIVITY}.reasonSeparator`)}
            {decision.reason}
          </>
        )}
      </>
    ),
    dateTime: decision.decidedAt,
    time: i18n.formatRelativeTime(decision.decidedAt),
    tone: decision.outcome === "approved" ? "success" : "danger",
  }));
}

/** The entry of a withdrawal or expiry, if the request closed so. */
function closedOf(i18n: IConsoleI18n, approval: IApproval, subject: ReactNode): ITimelineItem[] {
  if ((approval.status !== "withdrawn" && approval.status !== "expired") || approval.closedAt === null)
    return [];
  return [
    {
      id: `${approval.id}-closed`,
      title: (
        <>
          {i18n.fixed(`${ACTIVITY}.closed.${approval.status}`)} {subject}
        </>
      ),
      description:
        approval.withdrawalReason === null ? undefined : approvalReasonOf(i18n, approval.withdrawalReason),
      dateTime: approval.closedAt,
      time: i18n.formatRelativeTime(approval.closedAt),
      tone: "warning",
    },
  ];
}
