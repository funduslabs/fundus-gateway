import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IApproval } from "@fundusstack/gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useApprovalDecision } from "../hooks/useApprovalDecision.ts";
import type { IApprovalDecisionProps } from "../interfaces/IApprovalDecisionProps.ts";
import { ApprovalDecisionForm } from "./ApprovalDecisionForm.tsx";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * Approve or reject, for approvers, while the request is pending. Where
 * the request's policy keeps the author of the server from deciding, or the request
 * is closed, it says who decides or what happened instead.
 * @param props The request to decide.
 * @returns The decision, or the notice that replaces it.
 */
export function ApprovalDecision({ approval }: IApprovalDecisionProps): ReactElement {
  const i18n = useI18n();
  const { permissions: granted, principal } = usePlatform();
  const decision = useApprovalDecision(approval);
  if (approval.status !== "pending") return <ClosedNotice approval={approval} />;
  if (!granted.has(PERMISSIONS.approveServers)) {
    return (
      <Alert tone="info" title={i18n.fixed(`${DETAIL}.waitingTitle`)}>
        {i18n.fixed(`${DETAIL}.waitingDescription`)}
      </Alert>
    );
  }
  if (
    approval.policy.separation === "four_eyes" &&
    (approval.author ?? approval.requester).id === principal.id
  ) {
    return (
      <Alert tone="info" title={i18n.fixed(`${DETAIL}.fourEyesTitle`)}>
        {i18n.fixed(`${DETAIL}.fourEyesDescription`)}
      </Alert>
    );
  }
  return <ApprovalDecisionForm approval={approval} decision={decision} />;
}

/** How a closed request ended, with the way to its server. */
function ClosedNotice({ approval }: { readonly approval: IApproval }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const serverId = "tool" in approval.snapshot ? approval.snapshot.serverId : approval.subject.id;
  return (
    <Alert
      tone={approval.status === "approved" ? "success" : approval.status === "rejected" ? "danger" : "info"}
      title={i18n.fixed(`${DETAIL}.closedTitle.${approval.status}`)}
      actions={
        <Button asChild variant="secondary">
          <RouterLink to={path(consoleAreas.servers, serverId)}>
            {i18n.fixed(`${DETAIL}.openServer`)}
          </RouterLink>
        </Button>
      }
    >
      {i18n.fixed(`${DETAIL}.closedDescription.${approval.status}`)}
    </Alert>
  );
}
