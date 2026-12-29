import { gatewayQueryKey, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import type { IApproval } from "@fundusstack/gateway-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalVerdict } from "../interfaces/IApprovalVerdict.ts";
import type { IUseDecideApprovalArgs } from "../interfaces/IUseDecideApprovalArgs.ts";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * Approves or rejects an approval, with a reason that a rejection requires.
 * The decided approval replaces the cached one and every gateway query of
 * the session is refetched.
 * @param args The approval and what to do once it is decided.
 * @returns The mutation that decides the approval.
 */
export function useDecideApproval({
  approvalId,
  onDecided,
  flow,
}: IUseDecideApprovalArgs): UseMutationResult<IApproval, Error, IApprovalVerdict> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: flow.track(async ({ kind, text }: IApprovalVerdict) =>
      valueOrThrow(
        kind === "approve"
          ? await client.approvals.approve(approvalId, text === "" ? {} : { reason: text })
          : await client.approvals.reject(approvalId, { reason: text }),
      ),
    ),
    onSuccess: async (decided) => {
      onDecided();
      queryClient.setQueryData(gatewayQueryKey(scope, "approvals", "get", decided.id), decided);
      await queryClient.invalidateQueries({ queryKey: gatewayQueryKey(scope) });
      notifications.toast({ title: i18n.t(`${DETAIL}.decided.${decided.status}`), tone: "success" });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: gatewayQueryKey(scope, "approvals") }),
  });
}
