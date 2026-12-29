import { useApproval } from "@fundusstack/gateway-sdk/react";
import { Alert, Button, EmptyState, NavigationIcon, Spinner } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import type { ReactElement } from "react";
import type { IApprovalDetailProps } from "../interfaces/IApprovalDetailProps.ts";
import { ApprovalDecision } from "./ApprovalDecision.tsx";
import { ApprovalFindingsSection } from "./ApprovalFindingsSection.tsx";
import { ApprovalHistorySection } from "./ApprovalHistorySection.tsx";
import { ApprovalRequestSection } from "./ApprovalRequestSection.tsx";
import { ApprovalServerSnapshotSection } from "./ApprovalServerSnapshotSection.tsx";
import { ApprovalToolChangeSection } from "./ApprovalToolChangeSection.tsx";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * The decision, the request, its suspicious passages, its snapshot and its
 * history, once the request is read; a spinner before, a notice when it
 * cannot be read.
 * @param props The request whose details are shown.
 * @returns The sections of the request.
 */
export function ApprovalDetail({ approvalId }: IApprovalDetailProps): ReactElement {
  const i18n = useI18n();
  const approval = useApproval(approvalId);
  if (approval.data === undefined) {
    if (approval.isError) return <ApprovalLoadProblem error={approval.error} />;
    return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  }
  const snapshot = approval.data.snapshot;
  return (
    <>
      <ApprovalDecision approval={approval.data} />
      <ApprovalRequestSection approval={approval.data} />
      <ApprovalFindingsSection approval={approval.data} />
      {"tool" in snapshot ? (
        <ApprovalToolChangeSection snapshot={snapshot} />
      ) : (
        <ApprovalServerSnapshotSection snapshot={snapshot} />
      )}
      <ApprovalHistorySection approval={approval.data} />
    </>
  );
}

/** Why the request cannot be shown: it does not exist, or reading it failed. */
function ApprovalLoadProblem({ error }: { readonly error: unknown }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <RouterLink to={path(consoleAreas.approvals)}>{i18n.fixed(`${DETAIL}.back`)}</RouterLink>
    </Button>
  );
  return apiErrorOf(error)?.status === 404 ? (
    <EmptyState
      icon={<NavigationIcon name="inbox" />}
      title={i18n.fixed(`${DETAIL}.notFoundTitle`)}
      description={i18n.fixed(`${DETAIL}.notFoundDescription`)}
      actions={back}
    />
  ) : (
    <Alert tone="danger" role="alert" title={i18n.fixed(`${DETAIL}.loadFailedTitle`)} actions={back}>
      {i18n.fixed("pages.approvals.loadFailedDescription")}
    </Alert>
  );
}
