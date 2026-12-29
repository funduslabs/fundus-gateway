import type { IVersionedVirtualServer } from "@fundusstack/gateway-sdk";
import { gatewayQueryKey, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { type IUsageFlow, usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IVirtualServerFormValues } from "../interfaces/IVirtualServerFormValues.ts";

/**
 * Creates a virtual server with an `Idempotency-Key` per set of values, so
 * a retried request creates once, and opens it.
 * @param flow Reports how the flow ends.
 * @returns The mutation that creates a virtual server from the form's values.
 */
export function useCreateVirtualServer(
  flow: IUsageFlow,
): UseMutationResult<IVersionedVirtualServer, Error, IVirtualServerFormValues> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  // One key per set of values for the life of the form: values sent before are sent with the same
  // key, so a create whose answer was lost answers like the first time instead of
  // `virtual_server_slug_taken`, also after other values were tried in between.
  const keys = useRef(new Map<string, string>());
  const send = async (values: IVirtualServerFormValues) => {
    const creation = {
      name: values.name,
      slug: values.slug,
      description: values.description,
      tools: values.toolIds.map((toolId) => ({ toolId })),
    };
    const payload = JSON.stringify(creation);
    const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
    keys.current.set(payload, idempotencyKey);
    return valueOrThrow(await client.virtualServers.create(creation, { idempotencyKey }));
  };
  return useMutation({
    mutationFn: (values: IVirtualServerFormValues) => flow.track(send)(values),
    onSuccess: async (virtualServer) => {
      queryClient.setQueryData(
        gatewayQueryKey(scope, "virtual-servers", "get", virtualServer.id),
        virtualServer,
      );
      await queryClient.invalidateQueries({ queryKey: gatewayQueryKey(scope, "virtual-servers", "page") });
      notifications.toast({ title: i18n.t("pages.virtualServers.new.created"), tone: "success" });
      await navigate({ to: path(consoleAreas.virtualServers, virtualServer.id) });
    },
  });
}
