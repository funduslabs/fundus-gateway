import type { IVersionedServer } from "@fundusstack/gateway-sdk";
import { gatewayQueryKey, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { refetchAccess } from "../../../services/refetchAccess.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IRecommendationApplication } from "../interfaces/IRecommendationApplication.ts";
import type { IUseApplyRecommendedPermissionsArgs } from "../interfaces/IUseApplyRecommendedPermissionsArgs.ts";

/** Texts of `pages.access.recommended`. */
const RECOMMENDED = "pages.access.recommended";

/**
 * Applies one recommended permission of a server at the version of the
 * server it is called with. The request names an `Idempotency-Key`, so a
 * retry grants once.
 * @param args The server and what to do once the recommendation is applied.
 * @returns The mutation that applies a recommendation.
 */
export function useApplyRecommendedPermissions({
  serverId,
  onApplied,
  flow,
}: IUseApplyRecommendedPermissionsArgs): UseMutationResult<
  IVersionedServer,
  Error,
  IRecommendationApplication
> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useGatewayClient();
  const queryClient = useQueryClient();
  const keys = useRef(new Map<string, string>());
  const send = async ({ grant, etag: ifMatch }: IRecommendationApplication) => {
    const payload = JSON.stringify(grant);
    const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
    keys.current.set(payload, idempotencyKey);
    return valueOrThrow(
      await client.servers.applyRecommendedPermissions(serverId, [grant], {
        ifMatch,
        idempotencyKey,
      }),
    );
  };
  return useMutation({
    mutationFn: (application: IRecommendationApplication) => flow.track(send)(application),
    onSuccess: async () => {
      // A retry of a failed request repeats its key; the next request after a success is a new one.
      keys.current.clear();
      onApplied();
      notifications.toast({ title: i18n.t(`${RECOMMENDED}.applied`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    // Grants it stored before a refusal show; the recommendations are read again only when the dialog closes,
    // so a refusal stays readable even if the server no longer recommends anything.
    onError: () => void queryClient.invalidateQueries({ queryKey: gatewayQueryKey(scope, "permissions") }),
  });
}
