import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/** The approval to decide and what to do once it is decided. */
interface IUseDecideApprovalArgs {
  /** The approval. */
  readonly approvalId: string;
  /** Called once the gateway took the decision. */
  readonly onDecided: () => void;
}

/**
 * Approves or rejects an approval, with a reason that a rejection requires.
 * The decided approval replaces the cached one and every gateway query of
 * the session is refetched.
 * @param args The approval and what to do once it is decided.
 * @returns The mutation that decides the approval.
 */
export function useDecideApproval({ approvalId, onDecided }: IUseDecideApprovalArgs) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, text }: { kind: "approve" | "reject"; text: string }) =>
      kind === "approve"
        ? client.approvals.approve(approvalId, text === "" ? {} : { reason: text })
        : client.approvals.reject(approvalId, { reason: text }),
    onSuccess: async (decided) => {
      onDecided();
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "approvals", "get", decided.id), decided);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope) });
      notifications.toast({ title: i18n.t(`${DETAIL}.decided.${decided.status}`), tone: "success" });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "approvals") }),
  });
}
