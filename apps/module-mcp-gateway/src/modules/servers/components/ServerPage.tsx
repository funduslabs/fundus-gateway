import { isFundusError } from "../../../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { serverTabs } from "@fundusstack/mcp-gateway-contracts/extension-points";
import type { Server } from "@fundusstack/mcp-gateway-sdk";
import { useApprovals, useServer } from "@fundusstack/mcp-gateway-sdk/react";
import { useLanguage, usePlatform, usePlugin } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  EmptyState,
  NavigationIcon,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@fundusstack/ui";
import { Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import { ObserveModeSwitch } from "../../../components/ObserveModeSwitch.tsx";
import { StopButton } from "../../../components/StopButton.tsx";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { ServerActivityTab } from "./ServerActivityTab.tsx";
import { ServerCredentialsTab } from "./ServerCredentialsTab.tsx";
import { ServerOverviewTab } from "./ServerOverviewTab.tsx";
import { ServersBreadcrumb } from "./ServersBreadcrumb.tsx";
import { ServerStatus } from "../../../components/ServerStatus.tsx";
import { ServerStatusAction } from "./ServerStatusAction.tsx";
import { ServerToolsTab } from "./ServerToolsTab.tsx";
import { ServerVirtualServersTab } from "./ServerVirtualServersTab.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.servers.detail`. */
const DETAIL = "pages.servers.detail";

/** The gateway's own tabs of a server, in order; the tabs of other modules follow (`serverTabs`). */
const tabs = ["overview", "tools", "credentials", "virtualServers", "activity"] as const;
type ServerTab = (typeof tabs)[number];

/** The value of the tab of a plugin of `serverTabs`, apart from the gateway's own. */
const pluginTab = (key: string) => `plugin:${key}`;

/** The tabs only people who manage servers see; the service refuses the others their reads. */
const managerTabs: readonly ServerTab[] = ["credentials", "virtualServers"];

/** `/mcp-gateway/servers/$serverId`. */
export function ServerRouteComponent() {
  const { serverId = "" } = useParams({ strict: false });
  return <ServerPage serverId={serverId} />;
}

/**
 * One server: what it is and where it stands, with the next step to take,
 * and in tabs its overview, its tools with their pinned definitions, its
 * credential configuration (never a value), the virtual servers that use
 * it and its approval history. Approvers block and unblock it here; they
 * may open the page without managing servers, which hides what only
 * managers may read.
 */
export function ServerPage({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.servers}
      anyPermission={[permissions.manageServers, permissions.approveServers]}
      textKey="servers"
      title={<ServerTitle serverId={serverId} />}
      description={i18n.t(`${DETAIL}.description`)}
      breadcrumb={<ServersBreadcrumb current={<ServerTitle serverId={serverId} />} />}
      actions={<ServerActions serverId={serverId} />}
    >
      <ServerDetail serverId={serverId} />
    </ConsolePage>
  );
}

/** The name, once it is read. */
function ServerTitle({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const server = useServer(serverId);
  return <>{server.data?.name ?? i18n.t(`${DETAIL}.title`)}</>;
}

/**
 * Who has access to it; block or unblock, for approvers, while the server
 * is approved or blocked; and its kill switch, for people who may stop it.
 */
function ServerActions({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const server = useServer(serverId);
  const inEffect = useKillSwitchesInEffect({ server: [serverId], scope: ["server"] });
  if (server.data === undefined) return null;
  const stop = inEffect.data?.[0];
  return (
    <>
      <Button asChild variant="secondary">
        <Link to={path(consoleAreas.access, "servers", serverId)}>{i18n.t(`${DETAIL}.access`)}</Link>
      </Button>{" "}
      <ServerStatusAction server={server.data} />{" "}
      {server.data.status === "approved" || stop !== undefined ? (
        <StopButton target={{ scope: "server", serverId, name: server.data.name }} inEffect={stop} />
      ) : null}
    </>
  );
}

function ServerDetail({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const visible = granted.has(permissions.manageServers)
    ? tabs
    : tabs.filter((name) => !managerTabs.includes(name));
  const server = useServer(serverId);
  const language = useLanguage();
  const plugins = usePlugin(serverTabs);
  const [chosen, setTab] = useState<string>("overview");
  // A tab that went away with a permission or its plugin falls back to the overview.
  const tab =
    (visible as readonly string[]).includes(chosen) ||
    plugins.some((plugin) => pluginTab(plugin.key) === chosen)
      ? chosen
      : "overview";
  // A failed refetch keeps showing what was read; only a first read that fails replaces it.
  if (server.data === undefined) {
    if (server.isError) return <ServerMissing error={server.error} />;
    return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  }
  return (
    <>
      <p>
        <ServerStatus status={server.data.status} />
      </p>
      <ServerStopped serverId={server.data.id} />
      <NextStep server={server.data} onOpenTab={setTab} />
      <ObserveModeSwitch server={server.data} />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label={i18n.t(`${DETAIL}.tabs`)}>
          {visible.map((name) => (
            <TabsTrigger key={name} value={name}>
              {i18n.t(`${DETAIL}.tab.${name}`)}
            </TabsTrigger>
          ))}
          {plugins.map((plugin) => (
            <TabsTrigger key={plugin.key} value={pluginTab(plugin.key)}>
              {plugin.meta.label[language]}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview">
          <ServerOverviewTab server={server.data} />
        </TabsContent>
        <TabsContent value="tools">
          <ServerToolsTab server={server.data} />
        </TabsContent>
        {visible.includes("credentials") ? (
          <TabsContent value="credentials">
            <ServerCredentialsTab server={server.data} />
          </TabsContent>
        ) : null}
        {visible.includes("virtualServers") ? (
          <TabsContent value="virtualServers">
            <ServerVirtualServersTab server={server.data} />
          </TabsContent>
        ) : null}
        <TabsContent value="activity">
          <ServerActivityTab server={server.data} />
        </TabsContent>
        {plugins.map(({ key, Component }) => (
          <TabsContent key={key} value={pluginTab(key)}>
            <Component serverId={server.data.id} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}

/** Says that a kill switch stops the server, and why, to people who may read kill switches. */
function ServerStopped({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const inEffect = useKillSwitchesInEffect({ server: [serverId], scope: ["server"] });
  const stop = inEffect.data?.[0];
  if (stop === undefined) return null;
  return (
    <Alert tone="danger" title={i18n.t("pages.access.server.stoppedTitle")}>
      {i18n.t("pages.access.decision.stoppedServer", { reason: stop.reason })}
    </Alert>
  );
}

/**
 * What happens next with the server, and who does it: no state of a server
 * is a dead end. Links only lead where the session may go; the service
 * decides anyway.
 */
function NextStep({
  server,
  onOpenTab,
}: {
  readonly server: Server;
  readonly onOpenTab: (tab: ServerTab) => void;
}) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const mayApprove = granted.has(permissions.approveServers);
  const mayManage = granted.has(permissions.manageServers);
  const pending = useApprovals({ filter: { subject: [server.id], status: ["pending"] } });
  const tools = useAllServerTools(server.id);
  const approval = pending.data?.items[0];
  // Changed definitions and tools added since the approval both wait for an approver.
  const waiting = (tools.data ?? []).filter(
    (tool) => tool.status === "changed" || tool.status === "pending_approval",
  ).length;
  const text = (key: string, values?: Readonly<Record<string, string | number>>) =>
    i18n.t(`${DETAIL}.next.${key}`, values);

  if (server.status === "discovery_pending") {
    return server.discoveryNextStep === "configure_credentials" ? (
      <Alert
        tone="warning"
        title={text("configureCredentialsTitle")}
        actions={
          mayManage ? (
            <Button variant="secondary" onClick={() => onOpenTab("credentials")}>
              {text("configureCredentialsAction")}
            </Button>
          ) : undefined
        }
      >
        {text("configureCredentialsDescription")}
      </Alert>
    ) : (
      <Alert
        tone="warning"
        title={text("connectAccountTitle")}
        actions={
          <Button asChild variant="secondary">
            <Link to={path(consoleAreas.connections)}>{text("connectAccountAction")}</Link>
          </Button>
        }
      >
        {text("connectAccountDescription")}
      </Alert>
    );
  }
  if (server.status === "pending_approval") {
    return (
      <Alert
        tone="warning"
        title={text("pendingApprovalTitle", { count: tools.data?.length ?? 0 })}
        actions={
          mayApprove && approval !== undefined ? (
            <Button asChild variant="primary">
              <Link to={path(consoleAreas.approvals, approval.id)}>{text("reviewAction")}</Link>
            </Button>
          ) : undefined
        }
      >
        {text(mayApprove ? "pendingApprovalApprover" : "pendingApprovalDescription")}
      </Alert>
    );
  }
  if (server.status === "blocked") {
    return (
      <Alert tone="danger" title={text("blockedTitle")}>
        {server.statusReason === null
          ? text(mayApprove ? "blockedApprover" : "blockedDescription")
          : text(mayApprove ? "blockedApproverReason" : "blockedReason", { reason: server.statusReason })}
      </Alert>
    );
  }
  if (server.status === "rejected") {
    return (
      <Alert
        tone="danger"
        title={text("rejectedTitle")}
        actions={
          <Button variant="secondary" onClick={() => onOpenTab("activity")}>
            {text("rejectedAction")}
          </Button>
        }
      >
        {text("rejectedDescription")}
      </Alert>
    );
  }
  // No all-clear before every tool's definition is known to be approved.
  if (tools.isError) {
    return (
      <Alert
        tone="warning"
        role="alert"
        title={text("toolsUnknownTitle")}
        actions={
          <Button variant="secondary" onClick={() => void tools.refetch()}>
            {i18n.t("pages.servers.retry")}
          </Button>
        }
      >
        {text("toolsUnknownDescription")}
      </Alert>
    );
  }
  if (tools.data === undefined) return <Spinner label={i18n.t("pages.servers.tools.loading")} />;
  if (waiting > 0) {
    return (
      <Alert
        tone="warning"
        title={text("changedTitle", { count: waiting })}
        actions={
          mayApprove ? (
            <Button asChild variant="primary">
              <Link to={path(consoleAreas.approvals)}>{text("changedAction")}</Link>
            </Button>
          ) : undefined
        }
      >
        {text(mayApprove ? "changedApprover" : "changedDescription")}
      </Alert>
    );
  }
  return (
    <Alert
      tone="success"
      title={text("approvedTitle")}
      actions={
        mayManage ? (
          <Button asChild variant="secondary">
            <Link to={path(consoleAreas.virtualServers, "new")}>{text("approvedAction")}</Link>
          </Button>
        ) : undefined
      }
    >
      {text("approvedDescription")}
    </Alert>
  );
}

/**
 * Shown when a server cannot be read: missing (or not readable, which the
 * gateway answers the same way, `404`) or the gateway failed.
 */
function ServerMissing({ error }: { readonly error: unknown }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <Link to={path(consoleAreas.servers)}>{i18n.t(`${DETAIL}.back`)}</Link>
    </Button>
  );
  if (isFundusError(error) && (error.status === 404 || error.code === "bad_request")) {
    return (
      <EmptyState
        icon={<NavigationIcon name="server" />}
        title={i18n.t(`${DETAIL}.notFoundTitle`)}
        description={i18n.t(`${DETAIL}.notFoundDescription`)}
        actions={back}
      />
    );
  }
  return (
    <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.loadFailedTitle`)} actions={back}>
      {i18n.t("pages.servers.loadFailedDescription")}
    </Alert>
  );
}
