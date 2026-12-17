import { useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "./useI18n.ts";
import { refetchAccess } from "../services/refetchAccess.ts";

/** Texts of `pages.killSwitches.release`. */
const RELEASE = "pages.killSwitches.release";

/** The kill switch to lift, why, and what to do once it is lifted. */
interface IUseReleaseKillSwitchArgs {
  /** The kill switch. */
  readonly killSwitchId: string;
  /** The reason as entered; it is trimmed. */
  readonly reason: string;
  /** Called once the gateway took the release. */
  readonly onReleased: () => void;
}

/**
 * Lifts a kill switch with a reason and refetches what it stopped, also
 * when the release fails, so a kill switch left `releasing` shows as it
 * stands.
 * @param args The kill switch, the reason and what to do once it is lifted.
 * @returns The mutation that releases the kill switch.
 */
export function useReleaseKillSwitch({ killSwitchId, reason, onReleased }: IUseReleaseKillSwitchArgs) {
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
