import type { VersionedVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import {
  mcpGatewayQueryKey,
  useMcpGatewayClient,
  useVirtualServer,
} from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Spinner } from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { VirtualServerMissing } from "./VirtualServerMissing.tsx";
import { VirtualServerForm, type VirtualServerFormValues } from "./VirtualServerForm.tsx";
import { VirtualServersBreadcrumb } from "./VirtualServersBreadcrumb.tsx";
import { useI18n } from "../../../providers/i18n.tsx";

/** `/mcp-gateway/virtual-servers/$virtualServerId/edit`. */
export function EditVirtualServerRouteComponent() {
  const { virtualServerId = "" } = useParams({ strict: false });
  return <EditVirtualServerPage virtualServerId={virtualServerId} />;
}

/** Changes the name, description and tools of a virtual server; its URL name stays. */
export function EditVirtualServerPage({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.virtualServers}
      textKey="virtualServers"
      title={i18n.t("pages.virtualServers.edit.title")}
      description={i18n.t("pages.virtualServers.edit.description")}
      breadcrumb={<VirtualServersBreadcrumb current={i18n.t("pages.virtualServers.edit.title")} />}
    >
      <EditVirtualServer virtualServerId={virtualServerId} />
    </ConsolePage>
  );
}

function EditVirtualServer({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useVirtualServer(virtualServerId);
  // A failed refetch keeps the form and what was typed; only a first read that fails replaces it.
  if (virtualServer.data === undefined) {
    if (virtualServer.isError) return <VirtualServerMissing error={virtualServer.error} />;
    return <Spinner label={i18n.t("pages.virtualServers.detail.loading")} />;
  }
  return <ChangeVirtualServer key={virtualServer.data.id} virtualServer={virtualServer.data} />;
}

/**
 * The form and its save: `PATCH` with the `ETag` of the version the form
 * started from, so another person's change in the meantime is a `412`
 * instead of being overwritten; refetches do not reset what was typed.
 */
function ChangeVirtualServer(props: { readonly virtualServer: VersionedVirtualServer }) {
  const [virtualServer] = useState(props.virtualServer);
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  const detailPath = path(consoleAreas.virtualServers, virtualServer.id);
  const update = useMutation({
    mutationFn: (values: VirtualServerFormValues) =>
      client.virtualServers.update(
        virtualServer.id,
        {
          name: values.name,
          description: values.description,
          tools: values.toolIds.map((toolId) => ({ toolId })),
        },
        { ifMatch: virtualServer.etag },
      ),
    onSuccess: async (changed) => {
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "virtual-servers", "get", changed.id), changed);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "page") });
      notifications.toast({ title: i18n.t("pages.virtualServers.edit.saved"), tone: "success" });
      await navigate({ to: detailPath });
    },
  });
  return (
    <VirtualServerForm
      initial={virtualServer}
      pending={update.isPending}
      error={update.error}
      onSubmit={(values) => update.mutate(values)}
      cancelPath={detailPath}
    />
  );
}
