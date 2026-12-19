import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IDecideReidentificationArgs } from "../interfaces/IDecideReidentificationArgs.ts";
import type { IUseDecideReidentificationArgs } from "../interfaces/IUseDecideReidentificationArgs.ts";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * Approves or rejects a re-identification request, as the second person,
 * with the comment both need.
 * @param args The request and what to do once it is decided.
 * @returns The mutation that decides the request.
 */
export function useDecideReidentification({
  reidentificationId,
  onDecided,
}: IUseDecideReidentificationArgs): UseMutationResult<IReidentification, Error, IDecideReidentificationArgs> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, reason }: IDecideReidentificationArgs) =>
      valueOrThrow(
        kind === "approve"
          ? await client.reidentifications.approve(reidentificationId, { reason })
          : await client.reidentifications.reject(reidentificationId, { reason }),
      ),
    onSuccess: async (decided) => {
      onDecided();
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "reidentifications", "get", decided.id), decided);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") });
      notifications.toast({ title: i18n.t(`${DETAIL}.decidedToast.${decided.status}`), tone: "success" });
    },
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") }),
  });
}
