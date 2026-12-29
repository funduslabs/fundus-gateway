import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IApproval, IServer } from "@fundusstack/gateway-sdk";
import { useApprovals } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button } from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { INextStepProps } from "../interfaces/INextStepProps.ts";
import type { IServerTab } from "../interfaces/IServerTab.ts";
import { NextStepTools } from "./NextStepTools.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.servers.detail.next`. */
const NEXT = "pages.servers.detail.next";

/**
 * What happens next with the server, and who does it: no state of a server
 * is a dead end. Links only lead where the session may go; the service
 * decides anyway.
 * @param props The server and how a step opens a tab.
 * @returns The next step.
 */
export function NextStep({ server, onOpenTab }: INextStepProps): ReactElement {
  const { permissions: granted } = usePlatform();
  const canApprove = granted.has(PERMISSIONS.approveServers);
  const canManage = granted.has(PERMISSIONS.manageServers);
  const pending = useApprovals({ filter: { subject: [server.id], status: ["pending"] } });
  const tools = useAllServerTools(server.id);
  if (server.status === "discovery_pending")
    return <NextStepDiscovery server={server} canManage={canManage} onOpenTab={onOpenTab} />;
  if (server.status === "pending_approval") {
    const approval = pending.data?.items[0];
    return (
      <NextStepApproval toolCount={tools.data?.length ?? 0} canApprove={canApprove} approval={approval} />
    );
  }
  if (server.status === "blocked") return <NextStepBlocked server={server} canApprove={canApprove} />;
  if (server.status === "rejected") return <NextStepRejected onOpenTab={onOpenTab} />;
  return <NextStepTools tools={tools} canApprove={canApprove} canManage={canManage} />;
}

/** The credential to configure, or the account the registering person connects. */
function NextStepDiscovery({
  server,
  canManage,
  onOpenTab,
}: {
  readonly server: IServer;
  readonly canManage: boolean;
  readonly onOpenTab: (tab: IServerTab) => void;
}) {
  const i18n = useI18n();
  if (server.discoveryNextStep !== "configure_credentials") return <NextStepConnectAccount server={server} />;
  return (
    <Alert
      tone="warning"
      title={i18n.fixed(`${NEXT}.configureCredentialsTitle`)}
      actions={
        canManage ? (
          <Button variant="secondary" onClick={() => onOpenTab("credentials")}>
            {i18n.fixed(`${NEXT}.configureCredentialsAction`)}
          </Button>
        ) : undefined
      }
    >
      {i18n.fixed(`${NEXT}.configureCredentialsDescription`)}
    </Alert>
  );
}

/** The registering person's account to connect, on My connections for this server. */
function NextStepConnectAccount({ server }: { readonly server: IServer }) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <Alert
      tone="warning"
      title={i18n.fixed(`${NEXT}.connectAccountTitle`)}
      actions={
        <Button asChild variant="secondary">
          <Link to={path(consoleAreas.connections)} search={{ server: server.id }}>
            {i18n.fixed(`${NEXT}.connectAccountAction`)}
          </Link>
        </Button>
      }
    >
      {i18n.fixed(`${NEXT}.connectAccountDescription`)}
    </Alert>
  );
}

/** The approval the server waits for, with the way to it for approvers. */
function NextStepApproval({
  toolCount,
  canApprove,
  approval,
}: {
  readonly toolCount: number;
  readonly canApprove: boolean;
  readonly approval: IApproval | undefined;
}) {
  const i18n = useI18n();
  const path = useConsolePath();
  const { principal } = usePlatform();
  const isOwn = approval !== undefined && approval.author?.id === principal.id;
  const text = isOwn
    ? "pendingApprovalOwn"
    : canApprove
      ? "pendingApprovalApprover"
      : "pendingApprovalDescription";
  return (
    <Alert
      tone="warning"
      title={i18n.t(`${NEXT}.pendingApprovalTitle`, { count: toolCount })}
      actions={
        canApprove && !isOwn && approval !== undefined ? (
          <Button asChild variant="primary">
            <Link to={path(consoleAreas.approvals, approval.id)}>{i18n.fixed(`${NEXT}.reviewAction`)}</Link>
          </Button>
        ) : undefined
      }
    >
      {i18n.fixed(`${NEXT}.${text}`)}
    </Alert>
  );
}

/** Why the server is blocked, and who unblocks it. */
function NextStepBlocked({ server, canApprove }: { readonly server: IServer; readonly canApprove: boolean }) {
  const i18n = useI18n();
  return (
    <Alert tone="danger" title={i18n.fixed(`${NEXT}.blockedTitle`)}>
      {server.statusReason === null
        ? i18n.fixed(`${NEXT}.${canApprove ? "blockedApprover" : "blockedDescription"}`)
        : i18n.t(`${NEXT}.${canApprove ? "blockedApproverReason" : "blockedReason"}`, {
            reason: server.statusReason,
          })}
    </Alert>
  );
}

/** That the server was rejected, with the way to why. */
function NextStepRejected({ onOpenTab }: { readonly onOpenTab: (tab: IServerTab) => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      title={i18n.fixed(`${NEXT}.rejectedTitle`)}
      actions={
        <Button variant="secondary" onClick={() => onOpenTab("activity")}>
          {i18n.fixed(`${NEXT}.rejectedAction`)}
        </Button>
      }
    >
      {i18n.fixed(`${NEXT}.rejectedDescription`)}
    </Alert>
  );
}
