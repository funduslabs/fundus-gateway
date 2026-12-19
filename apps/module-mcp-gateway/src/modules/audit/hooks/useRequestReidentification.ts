import { mcpGatewayQueryKey, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.audit.request`. */
const REQUEST = "pages.audit.request";

/**
 * Asks who is behind a pseudonym, citing calls of it, with the reason it
 * is called with, and opens the request once it is sent. The request names
 * an `Idempotency-Key`, so a retry asks once.
 * @param auditRecordIds The cited calls.
 * @returns The mutation that sends the request.
 */
export function useRequestReidentification(
  auditRecordIds: readonly string[],
): UseMutationResult<IReidentification, Error, string> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  const keys = useRef(new Map<string, string>());
  return useMutation({
    mutationFn: async (text: string) => {
      const payload = JSON.stringify({ auditRecordIds, reason: text });
      const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
      keys.current.set(payload, idempotencyKey);
      return valueOrThrow(
        await client.reidentifications.create({ auditRecordIds, reason: text }, { idempotencyKey }),
      );
    },
    onSuccess: async (requested) => {
      // A retry of a failed request repeats its key; the next request after a success is a new one.
      keys.current.clear();
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "reidentifications") });
      notifications.toast({ title: i18n.t(`${REQUEST}.sent`), tone: "success" });
      await navigate({ to: path(consoleAreas.audit, "reidentifications", requested.id) });
    },
  });
}
