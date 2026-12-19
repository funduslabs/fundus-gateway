import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IApproval, IServer } from "@fundusstack/mcp-gateway-sdk";
import { useApprovals } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button } from "@fundusstack/ui";
import { Link } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { INextStepProps } from "../interfaces/INextStepProps.ts";
import type { ServerTab } from "../interfaces/ServerTab.ts";
import { NextStepTools } from "./NextStepTools.tsx";

/** Texts of `pages.servers.detail.next`. */
const NEXT = "pages.servers.detail.next";

/**
 * What happens next with the server, and who does it: no state of a server
 * is a dead end. Links only lead where the session may go; the service
 * decides anyway.
 * @param props The server and how a step opens a tab.
 * @returns The next step.
 */
export function NextStep({ server, onOpenTab }: INextStepProps) {
  const { permissions: granted } = usePlatform();
  const mayApprove = granted.has(PERMISSIONS.approveServers);
  const mayManage = granted.has(PERMISSIONS.manageServers);
  const pending = useApprovals({ filter: { subject: [server.id], status: ["pending"] } });
  const tools = useAllServerTools(server.id);
  if (server.status === "discovery_pending")
    return <NextStepDiscovery server={server} mayManage={mayManage} onOpenTab={onOpenTab} />;
  if (server.status === "pending_approval") {
    const approval = pending.data?.items[0];
    return (
      <NextStepApproval toolCount={tools.data?.length ?? 0} mayApprove={mayApprove} approval={approval} />
    );
  }
  if (server.status === "blocked") return <NextStepBlocked server={server} mayApprove={mayApprove} />;
  if (server.status === "rejected") return <NextStepRejected onOpenTab={onOpenTab} />;
  return <NextStepTools tools={tools} mayApprove={mayApprove} mayManage={mayManage} />;
}

/** The credential to configure, or the account the registering person connects. */
function NextStepDiscovery({
  server,
  mayManage,
  onOpenTab,
}: {
  readonly server: IServer;
  readonly mayManage: boolean;
  readonly onOpenTab: (tab: ServerTab) => void;
}) {
  const i18n = useI18n();
  const path = useConsolePath();
  return server.discoveryNextStep === "configure_credentials" ? (
    <Alert
      tone="warning"
      title={i18n.t(`${NEXT}.configureCredentialsTitle`)}
      actions={
        mayManage ? (
          <Button variant="secondary" onClick={() => onOpenTab("credentials")}>
            {i18n.t(`${NEXT}.configureCredentialsAction`)}
          </Button>
        ) : undefined
      }
    >
      {i18n.t(`${NEXT}.configureCredentialsDescription`)}
    </Alert>
  ) : (
    <Alert
      tone="warning"
      title={i18n.t(`${NEXT}.connectAccountTitle`)}
      actions={
        <Button asChild variant="secondary">
          <Link to={path(consoleAreas.connections)}>{i18n.t(`${NEXT}.connectAccountAction`)}</Link>
        </Button>
      }
    >
      {i18n.t(`${NEXT}.connectAccountDescription`)}
    </Alert>
  );
}

/** The approval the server waits for, with the way to it for approvers. */
function NextStepApproval({
  toolCount,
  mayApprove,
  approval,
}: {
  readonly toolCount: number;
  readonly mayApprove: boolean;
  readonly approval: IApproval | undefined;
}) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Alert
      tone="warning"
      title={i18n.t(`${NEXT}.pendingApprovalTitle`, { count: toolCount })}
      actions={
        mayApprove && approval !== undefined ? (
          <Button asChild variant="primary">
            <Link to={path(consoleAreas.approvals, approval.id)}>{i18n.t(`${NEXT}.reviewAction`)}</Link>
          </Button>
        ) : undefined
      }
    >
      {i18n.t(`${NEXT}.${mayApprove ? "pendingApprovalApprover" : "pendingApprovalDescription"}`)}
    </Alert>
  );
}

/** Why the server is blocked, and who unblocks it. */
function NextStepBlocked({ server, mayApprove }: { readonly server: IServer; readonly mayApprove: boolean }) {
  const i18n = useI18n();
  return (
    <Alert tone="danger" title={i18n.t(`${NEXT}.blockedTitle`)}>
      {server.statusReason === null
        ? i18n.t(`${NEXT}.${mayApprove ? "blockedApprover" : "blockedDescription"}`)
        : i18n.t(`${NEXT}.${mayApprove ? "blockedApproverReason" : "blockedReason"}`, {
            reason: server.statusReason,
          })}
    </Alert>
  );
}

/** That the server was rejected, with the way to why. */
function NextStepRejected({ onOpenTab }: { readonly onOpenTab: (tab: ServerTab) => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      title={i18n.t(`${NEXT}.rejectedTitle`)}
      actions={
        <Button variant="secondary" onClick={() => onOpenTab("activity")}>
          {i18n.t(`${NEXT}.rejectedAction`)}
        </Button>
      }
    >
      {i18n.t(`${NEXT}.rejectedDescription`)}
    </Alert>
  );
}
