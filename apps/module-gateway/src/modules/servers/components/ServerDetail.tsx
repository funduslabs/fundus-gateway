import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { serverTabs } from "@fundusstack/gateway-sdk/extension-points";
import type { IServer } from "@fundusstack/gateway-sdk";
import { useServer } from "@fundusstack/gateway-sdk/react";
import { NeverRecord, useLanguage, usePlatform, usePlugin } from "@fundusstack/module-sdk";
import { Spinner, Tabs, TabsContent, TabsList, TabsTrigger } from "@fundusstack/module-sdk/components";
import { useState, type ReactElement } from "react";
import { ObserveModeSwitch } from "../../../components/ObserveModeSwitch.tsx";
import { ServerStatus } from "../../../components/ServerStatus.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import { managerTabs } from "../constants/managerTabs.ts";
import { SERVER_DETAIL_TABS } from "../constants/SERVER_DETAIL_TABS.ts";
import type { IServerDetailProps } from "../interfaces/IServerDetailProps.ts";
import type { IServerTab } from "../interfaces/IServerTab.ts";
import { pluginTab } from "../services/pluginTab.ts";
import { NextStep } from "./NextStep.tsx";
import { ServerActivityTab } from "./ServerActivityTab.tsx";
import { ServerCredentialsTab } from "./ServerCredentialsTab.tsx";
import { ServerMissing } from "./ServerMissing.tsx";
import { ServerOverviewTab } from "./ServerOverviewTab.tsx";
import { ServerStopped } from "./ServerStopped.tsx";
import { ServerToolsTab } from "./ServerToolsTab.tsx";
import { ServerVirtualServersTab } from "./ServerVirtualServersTab.tsx";

/** Texts of `pages.servers.detail`. */
const DETAIL = "pages.servers.detail";

/**
 * Where the server stands, its next step and its tabs, once it is read.
 * @param props The server.
 * @returns The detail, a spinner while it is read, or why it cannot be read.
 */
export function ServerDetail({ serverId }: IServerDetailProps): ReactElement {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const visible = granted.has(PERMISSIONS.manageServers)
    ? SERVER_DETAIL_TABS
    : SERVER_DETAIL_TABS.filter((name) => !managerTabs.includes(name));
  const server = useServer(serverId);
  const plugins = usePlugin(serverTabs);
  const [chosen, setTab] = useState<string>("overview");
  // A tab that went away with a permission or its plugin falls back to the overview.
  const tab =
    visible.some((name) => name === chosen) || plugins.some((plugin) => pluginTab(plugin.key) === chosen)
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
        <ServerDetailTabList visible={visible} />
        <ServerDetailTabContents server={server.data} visible={visible} />
      </Tabs>
    </>
  );
}

/** The triggers of the gateway's tabs the session may see and of the plugins' tabs. */
function ServerDetailTabList({ visible }: { readonly visible: readonly IServerTab[] }) {
  const i18n = useI18n();
  const language = useLanguage();
  const plugins = usePlugin(serverTabs);
  return (
    <TabsList aria-label={i18n.t(`${DETAIL}.tabs`)}>
      {visible.map((name) => (
        <TabsTrigger key={name} value={name}>
          {i18n.fixed(`${DETAIL}.tab.${name}`)}
        </TabsTrigger>
      ))}
      {plugins.map((plugin) => (
        <TabsTrigger key={plugin.key} value={pluginTab(plugin.key)}>
          {plugin.meta.label[language]}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

/** The contents of the gateway's tabs the session may see and of the plugins' tabs. */
function ServerDetailTabContents({
  server,
  visible,
}: {
  readonly server: IServer;
  readonly visible: readonly IServerTab[];
}) {
  const plugins = usePlugin(serverTabs);
  return (
    <>
      <TabsContent value="overview">
        <ServerOverviewTab server={server} />
      </TabsContent>
      <TabsContent value="tools">
        <ServerToolsTab server={server} />
      </TabsContent>
      {visible.includes("credentials") ? (
        <TabsContent value="credentials">
          <NeverRecord>
            <ServerCredentialsTab server={server} />
          </NeverRecord>
        </TabsContent>
      ) : null}
      {visible.includes("virtualServers") ? (
        <TabsContent value="virtualServers">
          <ServerVirtualServersTab server={server} />
        </TabsContent>
      ) : null}
      <TabsContent value="activity">
        <ServerActivityTab server={server} />
      </TabsContent>
      {plugins.map(({ key, Component }) => (
        <TabsContent key={key} value={pluginTab(key)}>
          <Component serverId={server.id} />
        </TabsContent>
      ))}
    </>
  );
}
