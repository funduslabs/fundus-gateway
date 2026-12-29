import type { IPermissionGrant, IVersionedPermission } from "@fundusstack/gateway-sdk";
import { useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { refetchAccess } from "../../../services/refetchAccess.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IUseGrantAccessArgs } from "../interfaces/IUseGrantAccessArgs.ts";

/** Texts of `pages.access.grant`. */
const GRANT = "pages.access.grant";

/**
 * Grants access to a server or one of its tools. The request names an
 * `Idempotency-Key`, so a retry grants once; access is refetched also when
 * the grant fails, as a grant held up in the outbox (`503`) is stored.
 * @param args The server's name and what to do once access is granted.
 * @returns The mutation that grants access.
 */
export function useGrantAccess({
  serverName,
  onGranted,
  flow,
}: IUseGrantAccessArgs): UseMutationResult<IVersionedPermission, Error, IPermissionGrant> {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useGatewayClient();
  const queryClient = useQueryClient();
  // One key per grant asked for, so a retry of the same grant is answered like the first request.
  const keys = useRef(new Map<string, string>());
  const send = async (request: IPermissionGrant) => {
    const payload = JSON.stringify(request);
    const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
    keys.current.set(payload, idempotencyKey);
    return valueOrThrow(await client.permissions.create(request, { idempotencyKey }));
  };
  return useMutation({
    mutationFn: (request: IPermissionGrant) => flow.track(send)(request),
    onSuccess: async () => {
      // A retry of a failed request repeats its key; the next request after a success is a new one.
      keys.current.clear();
      onGranted();
      notifications.toast({ title: i18n.t(`${GRANT}.granted`, { name: serverName }), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    // A grant held up in the outbox (`503`) is stored: show it as it stands.
    onError: () => void refetchAccess(queryClient, scope),
  });
}
