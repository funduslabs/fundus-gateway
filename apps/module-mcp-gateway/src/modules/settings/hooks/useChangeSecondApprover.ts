import type { IVersionedSettings } from "@fundusstack/mcp-gateway-sdk";
import {
  apiErrorOf,
  mcpGatewayQueryKey,
  useMcpGatewayClient,
  valueOrThrow,
} from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.settings.secondApprover`. */
const RULE = "pages.settings.secondApprover";

/**
 * Switches the rule that a server needs a second person, at the version of
 * the settings it is called with: a change meanwhile is refused (`412`) and
 * reads the settings again.
 * @param onChanged Called once the gateway took the change.
 * @returns The mutation that switches the rule.
 */
export function useChangeSecondApprover(
  onChanged: () => void,
): UseMutationResult<IVersionedSettings, Error, IVersionedSettings> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const queryKey = mcpGatewayQueryKey(scope, "settings");
  return useMutation({
    mutationFn: async (target: IVersionedSettings) =>
      valueOrThrow(
        await client.settings.update(
          target.id,
          { isSecondApproverRequired: !target.isSecondApproverRequired },
          { ifMatch: target.etag },
        ),
      ),
    onSuccess: async (changed) => {
      onChanged();
      notifications.toast({
        title: i18n.t(changed.isSecondApproverRequired ? `${RULE}.switchedOn` : `${RULE}.switchedOff`),
        tone: "success",
      });
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      if (apiErrorOf(error)?.status === 412) void queryClient.invalidateQueries({ queryKey });
    },
  });
}
