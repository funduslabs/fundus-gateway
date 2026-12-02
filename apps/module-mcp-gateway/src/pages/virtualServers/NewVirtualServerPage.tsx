import { useMcpGatewayClient, mcpGatewayQueryKey } from "@funduslabs/mcp-gateway-sdk/react";
import { usePlatform } from "@funduslabs/module-sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { ConsolePage } from "../../console/ConsolePage.tsx";
import { useConsolePath } from "../../console/useConsolePath.ts";
import { VirtualServerForm, type VirtualServerFormValues } from "./VirtualServerForm.tsx";
import { VirtualServersBreadcrumb } from "./VirtualServersBreadcrumb.tsx";

/** `/mcp-gateway/virtual-servers/new`: creates a virtual server from tools of approved servers. */
export default function NewVirtualServerPage() {
  const { i18n } = usePlatform();
  return (
    <ConsolePage
      area={consoleAreas.virtualServers}
      textKey="virtualServers"
      title={i18n.t("pages.virtualServers.new.title")}
      description={i18n.t("pages.virtualServers.new.description")}
      breadcrumb={<VirtualServersBreadcrumb current={i18n.t("pages.virtualServers.new.title")} />}
    >
      <CreateVirtualServer />
    </ConsolePage>
  );
}

/**
 * The form and its save: `POST /v1/virtual-servers` with an
 * `Idempotency-Key` per set of values, so a retried request creates once;
 * then the new virtual server's page.
 */
function CreateVirtualServer() {
  const { i18n, notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  // The last attempt: the same values are sent again with the same key, so a create whose answer
  // was lost answers like the first time instead of `virtual_server_slug_taken`; other values get a new key.
  const lastAttempt = useRef<{ readonly payload: string; readonly key: string } | undefined>(undefined);
  const create = useMutation({
    mutationFn: (values: VirtualServerFormValues) => {
      const creation = {
        name: values.name,
        slug: values.slug,
        description: values.description,
        tools: values.toolIds.map((toolId) => ({ toolId })),
      };
      const payload = JSON.stringify(creation);
      if (lastAttempt.current?.payload !== payload)
        lastAttempt.current = { payload, key: crypto.randomUUID() };
      return client.virtualServers.create(creation, { idempotencyKey: lastAttempt.current.key });
    },
    onSuccess: async (virtualServer) => {
      queryClient.setQueryData(
        mcpGatewayQueryKey(scope, "virtual-servers", "get", virtualServer.id),
        virtualServer,
      );
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "virtual-servers", "page") });
      notifications.toast({ title: i18n.t("pages.virtualServers.new.created"), tone: "success" });
      await navigate({ to: path(consoleAreas.virtualServers, virtualServer.id) });
    },
  });
  return (
    <VirtualServerForm
      pending={create.isPending}
      error={create.error}
      onSubmit={(values) => create.mutate(values)}
      cancelPath={path(consoleAreas.virtualServers)}
    />
  );
}
