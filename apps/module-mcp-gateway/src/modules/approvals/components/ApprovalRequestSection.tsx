import { Alert, DescriptionList, Link } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { approvalReasonOf } from "../../../services/approvalReasonOf.ts";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IApprovalRequestSectionProps } from "../interfaces/IApprovalRequestSectionProps.ts";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * Who asked, whose server it is while a second person has to decide, why, when, and what the approver should look at twice.
 * @param props The request whose requester and reason are shown.
 * @returns The section.
 */
export function ApprovalRequestSection({ approval }: IApprovalRequestSectionProps): ReactElement {
  const i18n = useI18n();
  const serverId = "tool" in approval.snapshot ? approval.snapshot.serverId : approval.subject.id;
  return (
    <ConsoleSection title={i18n.t(`${DETAIL}.requestTitle`)}>
      {approval.warnings.map((warning) => (
        <Alert key={warning} tone="warning" title={i18n.t(`pages.approvals.warning.${warning}`)}>
          {i18n.t(`${DETAIL}.warningDescription.${warning}`)}
        </Alert>
      ))}
      <DescriptionList
        items={[
          {
            key: "status",
            term: i18n.t(`${DETAIL}.status`),
            details: i18n.t(`pages.approvals.status.${approval.status}`),
          },
          {
            key: "requester",
            term: i18n.t(`${DETAIL}.requester`),
            details: <PrincipalName principal={approval.requester} />,
          },
          ...authorItemsOf(approval, i18n),
          {
            key: "reason",
            term: i18n.t(`${DETAIL}.reason`),
            details: approvalReasonOf(i18n, approval.reason),
          },
          {
            key: "createdAt",
            term: i18n.t(`${DETAIL}.createdAt`),
            details: i18n.formatDate(approval.createdAt, { dateStyle: "medium", timeStyle: "short" }),
          },
          { key: "server", term: i18n.t(`${DETAIL}.server`), details: <ServerLink serverId={serverId} /> },
        ]}
      />
    </ConsoleSection>
  );
}

/** Whose server or change it is, while a second person has to decide; nothing otherwise. */
function authorItemsOf({ author }: IApprovalRequestSectionProps["approval"], i18n: IConsoleI18n) {
  if (author === null) return [];
  return [{ key: "author", term: i18n.t(`${DETAIL}.author`), details: <PrincipalName principal={author} /> }];
}

/** "Open the server", to the server the request belongs to. */
function ServerLink({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Link asChild>
      <RouterLink to={path(consoleAreas.servers, serverId)}>{i18n.t(`${DETAIL}.openServer`)}</RouterLink>
    </Link>
  );
}
