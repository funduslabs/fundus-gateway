import { useVirtualServer } from "@fundusstack/gateway-sdk/react";
import { Button, Spinner } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { DeleteVirtualServer } from "./DeleteVirtualServer.tsx";
import { VirtualServerConnectSection } from "./VirtualServerConnectSection.tsx";
import { VirtualServerMissing } from "./VirtualServerMissing.tsx";
import { VirtualServerPermissionsSection } from "./VirtualServerPermissionsSection.tsx";
import { VirtualServerPropertiesSection } from "./VirtualServerPropertiesSection.tsx";
import { VirtualServersBreadcrumb } from "./VirtualServersBreadcrumb.tsx";
import { VirtualServerToolListSizeSection } from "./VirtualServerToolListSizeSection.tsx";
import { VirtualServerToolsSection } from "./VirtualServerToolsSection.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/**
 * One virtual server: the MCP URL clients connect to, its tools with the
 * status of their servers (a tool of a blocked server is unavailable), the
 * estimated size of its tool list, where its permissions are managed, and
 * edit and delete.
 * @param props The id of the virtual server.
 * @returns The page.
 */
export function VirtualServerPage({ virtualServerId }: { readonly virtualServerId: string }): ReactElement {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.virtualServers}
      textKey="virtualServers"
      title={<VirtualServerTitle virtualServerId={virtualServerId} />}
      description={i18n.fixed(`${DETAIL}.description`)}
      breadcrumb={
        <VirtualServersBreadcrumb current={<VirtualServerTitle virtualServerId={virtualServerId} />} />
      }
      actions={<VirtualServerActions virtualServerId={virtualServerId} />}
    >
      <VirtualServerDetail virtualServerId={virtualServerId} />
    </ConsolePage>
  );
}

/** The name, once it is read. */
function VirtualServerTitle({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useVirtualServer(virtualServerId);
  return <>{virtualServer.data?.name ?? i18n.fixed(`${DETAIL}.title`)}</>;
}

function VirtualServerActions({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const path = useConsolePath();
  const virtualServer = useVirtualServer(virtualServerId);
  if (virtualServer.data === undefined) return null;
  return (
    <>
      <Button asChild variant="secondary">
        <RouterLink to={path(consoleAreas.virtualServers, virtualServerId, "edit")}>
          {i18n.fixed(`${DETAIL}.edit`)}
        </RouterLink>
      </Button>{" "}
      <DeleteVirtualServer virtualServer={virtualServer.data} />
    </>
  );
}

function VirtualServerDetail({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useVirtualServer(virtualServerId);
  // A failed refetch keeps showing what was read; only a first read that fails replaces it.
  if (virtualServer.data === undefined) {
    if (virtualServer.isError) return <VirtualServerMissing error={virtualServer.error} />;
    return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  }
  return (
    <>
      <VirtualServerConnectSection virtualServer={virtualServer.data} />
      <VirtualServerToolsSection virtualServer={virtualServer.data} />
      <VirtualServerToolListSizeSection virtualServer={virtualServer.data} />
      <VirtualServerPermissionsSection virtualServer={virtualServer.data} />
      <VirtualServerPropertiesSection virtualServer={virtualServer.data} />
    </>
  );
}
