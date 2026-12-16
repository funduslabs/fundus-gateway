import type { VersionedVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useI18n } from "../../../providers/i18n.tsx";
import type { VirtualServerFormValues } from "../components/VirtualServerForm.tsx";

/** The virtual server to change, at the version the form started from, and where to go after. */
interface IUseUpdateVirtualServerArgs {
  /** The virtual server as the form started from it. */
  readonly virtualServer: VersionedVirtualServer;
  /** The path opened once the change is saved. */
  readonly detailPath: string;
}

/**
 * Saves a change of a virtual server at the version the form started from,
 * so another person's change in the meantime is a `412` instead of being
 * overwritten, and opens its page.
 * @param args The virtual server and the path opened after saving.
 * @returns The mutation that saves the form's values.
 */
export function useUpdateVirtualServer({ virtualServer, detailPath }: IUseUpdateVirtualServerArgs) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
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
}
