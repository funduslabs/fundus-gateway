import type { IVirtualServer } from "@fundusstack/gateway-sdk";
import { Alert, Button } from "@fundusstack/module-sdk/components";
import { GrantsTable } from "../../../components/GrantsTable.tsx";
import { useAllPermissions } from "../../../hooks/useAllPermissions.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/**
 * Who has access to the virtual server's tools: the grants on its tools and
 * on their servers' tools, each leading to its server's access, where they
 * are granted and revoked.
 * @param props The virtual server.
 * @returns The section with the grants.
 */
export function VirtualServerPermissionsSection({
  virtualServer,
}: {
  readonly virtualServer: IVirtualServer;
}): ReactElement {
  const i18n = useI18n();
  return (
    <ConsoleSection
      title={i18n.fixed(`${DETAIL}.permissionsTitle`)}
      description={i18n.fixed(`${DETAIL}.permissionsDescription`)}
    >
      {virtualServer.tools.length === 0 ? null : <ToolGrants virtualServer={virtualServer} />}
    </ConsoleSection>
  );
}

/** The grants on the virtual server's tools and on their servers' tools. */
function ToolGrants({ virtualServer }: { readonly virtualServer: IVirtualServer }) {
  const i18n = useI18n();
  const serverIds = [...new Set(virtualServer.tools.map((tool) => tool.serverId))];
  const toolIds = new Set(virtualServer.tools.map((tool) => tool.toolId));
  const servers = useAllServers();
  const grants = useAllPermissions({ server: serverIds });
  const relevant = (grants.data ?? []).filter((grant) =>
    grant.toolId === null ? grant.access === "tools" : toolIds.has(grant.toolId),
  );
  return grants.isError ? (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed("pages.access.server.grantsFailedTitle")}
      actions={
        <Button variant="secondary" onClick={() => void grants.refetch()}>
          {i18n.fixed("pages.virtualServers.retry")}
        </Button>
      }
    >
      {i18n.fixed("pages.access.loadFailedDescription")}
    </Alert>
  ) : (
    <GrantsTable
      grants={relevant}
      caption={i18n.t(`${DETAIL}.permissionsCaption`)}
      tools={virtualServer.tools.map((tool) => ({ id: tool.toolId, exposedName: tool.exposedName }))}
      servers={servers.data ?? []}
      isLoading={grants.isPending}
      empty={i18n.fixed(`${DETAIL}.noPermissions`)}
    />
  );
}
