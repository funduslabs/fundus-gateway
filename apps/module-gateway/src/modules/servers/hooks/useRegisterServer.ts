import type { IServerRegistration, IVersionedServer } from "@fundusstack/gateway-sdk";
import { gatewayQueryKey, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { type IUsageFlow, usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/**
 * Registers a server with an `Idempotency-Key` per set of values and opens
 * the new server.
 * @param flow Reports how the flow ends.
 * @returns The mutation that registers a server.
 */
export function useRegisterServer(
  flow: IUsageFlow,
): UseMutationResult<IVersionedServer, Error, IServerRegistration> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  // One key per set of values for the life of the form, as for virtual servers: a registration whose
  // answer was lost answers like the first time instead of `server_prefix_taken`.
  const keys = useRef(new Map<string, string>());
  const send = async (registration: IServerRegistration) => {
    const payload = JSON.stringify(registration);
    const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
    keys.current.set(payload, idempotencyKey);
    return valueOrThrow(await client.servers.create(registration, { idempotencyKey }));
  };
  return useMutation({
    mutationFn: (registration: IServerRegistration) => flow.track(send)(registration),
    onSuccess: async (server) => {
      queryClient.setQueryData(gatewayQueryKey(scope, "servers", "get", server.id), server);
      await queryClient.invalidateQueries({ queryKey: gatewayQueryKey(scope, "servers") });
      notifications.toast({
        title: i18n.t(`${REGISTER}.registered`, { name: server.name }),
        tone: "success",
      });
      await navigate({ to: path(consoleAreas.servers, server.id) });
    },
  });
}
