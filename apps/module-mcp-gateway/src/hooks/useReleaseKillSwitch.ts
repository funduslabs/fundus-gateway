import type { IVersionedKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import { useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "./useI18n.ts";
import { refetchAccess } from "../services/refetchAccess.ts";
import type { IUseReleaseKillSwitchArgs } from "../interfaces/IUseReleaseKillSwitchArgs.ts";

/** Texts of `pages.killSwitches.release`. */
const RELEASE = "pages.killSwitches.release";

/**
 * Lifts a kill switch with a reason and refetches what it stopped, also
 * when the release fails, so a kill switch left `releasing` shows as it
 * stands.
 * @param args The kill switch, the reason and what to do once it is lifted.
 * @returns The mutation that releases the kill switch.
 */
export function useReleaseKillSwitch({
  killSwitchId,
  reason,
  onReleased,
}: IUseReleaseKillSwitchArgs): UseMutationResult<IVersionedKillSwitch, Error, void> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => valueOrThrow(await client.killSwitches.release(killSwitchId, reason.trim())),
    onSuccess: async () => {
      onReleased();
      notifications.toast({ title: i18n.t(`${RELEASE}.released`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    onError: () => void refetchAccess(queryClient, scope),
  });
}
