import { Timeline } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { approvalReasonOf } from "../../../services/approvalReasonOf.ts";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalHistorySectionProps } from "../interfaces/IApprovalHistorySectionProps.ts";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * The decisions and how the request closed.
 * @param props The request whose decisions are shown.
 * @returns The section, or nothing while there is no decision and the request is open.
 */
export function ApprovalHistorySection({ approval }: IApprovalHistorySectionProps): ReactElement | null {
  const i18n = useI18n();
  if (approval.decisions.length === 0 && approval.closedAt === null) return null;
  return (
    <ConsoleSection title={i18n.fixed(`${DETAIL}.historyTitle`)}>
      <Timeline
        items={[
          ...approval.decisions.map((decision, index) => ({
            id: String(index),
            title: (
              <>
                {i18n.fixed(`${DETAIL}.decision.${decision.outcome}`)}{" "}
                <PrincipalName principal={decision.approver} />
              </>
            ),
            description: decision.reason ?? undefined,
            dateTime: decision.decidedAt,
            time: i18n.formatRelativeTime(decision.decidedAt),
            tone: decision.outcome === "approved" ? ("success" as const) : ("danger" as const),
          })),
          ...((approval.status === "withdrawn" || approval.status === "expired") && approval.closedAt !== null
            ? [
                {
                  id: "closed",
                  title: i18n.fixed(`pages.servers.activity.closed.${approval.status}`),
                  description:
                    approval.withdrawalReason === null
                      ? undefined
                      : approvalReasonOf(i18n, approval.withdrawalReason),
                  dateTime: approval.closedAt,
                  time: i18n.formatRelativeTime(approval.closedAt),
                  tone: "warning" as const,
                },
              ]
            : []),
        ]}
      />
    </ConsoleSection>
  );
}
