import type { IKillSwitchTrigger, IVersionedKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import { useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useI18n } from "./useI18n.ts";
import { refetchAccess } from "../services/refetchAccess.ts";

/** Texts of `pages.killSwitches.stop`. */
const STOP = "pages.killSwitches.stop";

/**
 * Triggers a kill switch with a reason (`mcp-gateway.use_kill_switch`):
 * answers once the next request is refused on every instance. The request
 * names an `Idempotency-Key`, so a retry stops once.
 * @param onDone Called once the kill switch stops its target.
 * @returns The mutation that triggers a kill switch.
 */
export function useTriggerKillSwitch(
  onDone: () => void,
): UseMutationResult<IVersionedKillSwitch, Error, IKillSwitchTrigger> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const keys = useRef(new Map<string, string>());
  return useMutation({
    mutationFn: async (trigger: IKillSwitchTrigger) => {
      const payload = JSON.stringify(trigger);
      const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
      keys.current.set(payload, idempotencyKey);
      return valueOrThrow(await client.killSwitches.create(trigger, { idempotencyKey }));
    },
    onSuccess: async () => {
      // A retry of a failed request repeats its key; the next request after a success is a new one.
      keys.current.clear();
      onDone();
      notifications.toast({ title: i18n.t(`${STOP}.stopped`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    // A kill switch held up in the outbox stops already: show it as it stands.
    onError: () => void refetchAccess(queryClient, scope),
  });
}
