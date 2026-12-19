import type { IServerRegistration, IVersionedServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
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
 * @returns The mutation that registers a server.
 */
export function useRegisterServer(): UseMutationResult<IVersionedServer, Error, IServerRegistration> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  // One key per set of values for the life of the form, as for virtual servers: a registration whose
  // answer was lost answers like the first time instead of `server_prefix_taken`.
  const keys = useRef(new Map<string, string>());
  return useMutation({
    mutationFn: async (registration: IServerRegistration) => {
      const payload = JSON.stringify(registration);
      const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
      keys.current.set(payload, idempotencyKey);
      return valueOrThrow(await client.servers.create(registration, { idempotencyKey }));
    },
    onSuccess: async (server) => {
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "servers", "get", server.id), server);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
      notifications.toast({
        title: i18n.t(`${REGISTER}.registered`, { name: server.name }),
        tone: "success",
      });
      await navigate({ to: path(consoleAreas.servers, server.id) });
    },
  });
}
