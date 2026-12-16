import { isFundusError } from "../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { VersionedServer } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Field,
  StatusIndicator,
  Switch,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { refetchAccess } from "../hooks/accessData.ts";
import { useI18n } from "../providers/i18n.tsx";

/** Texts of `pages.access.observe`. */
const OBSERVE = "pages.access.observe";

/** The message of a refused switch, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.status === 412) return `${OBSERVE}.errorChanged`;
  if (isFundusError(error) && error.status === 404) return `${OBSERVE}.errorForbidden`;
  return `${OBSERVE}.errorUnknown`;
}

/**
 * Observe mode of one server: calls without a
 * permission go through and are recorded as would-be denials, while
 * approval and every kill switch stay enforced. People who may approve
 * servers switch it after a confirmation that says what changes; anyone
 * else sees whether it is on.
 */
export function ObserveModeSwitch({ server: current }: { readonly server: VersionedServer }) {
  const i18n = useI18n();
  const { notifications, permissions: granted } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  // The version the confirmation was opened for: a change meanwhile is refused (`412`).
  const [confirming, setConfirming] = useState<VersionedServer | undefined>(undefined);
  // The confirmation has no trigger of its own: closing it gives the focus back to the switch.
  const switchRef = useRef<HTMLButtonElement>(null);
  const change = useMutation({
    mutationFn: (target: VersionedServer) =>
      client.servers.update(target.id, { observed: !target.observed }, { ifMatch: target.etag }),
    onSuccess: async (changed) => {
      setConfirming(undefined);
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "servers", "get", changed.id), changed);
      notifications.toast({
        title: i18n.t(changed.observed ? `${OBSERVE}.switchedOn` : `${OBSERVE}.switchedOff`, {
          name: changed.name,
        }),
        tone: "success",
      });
      await refetchAccess(queryClient, scope);
    },
    onError: (error) => {
      if (isFundusError(error) && error.status === 412)
        void queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
    },
  });
  if (!granted.has(permissions.approveServers)) {
    return (
      <StatusIndicator tone={current.observed ? "warning" : "neutral"}>
        {i18n.t(current.observed ? `${OBSERVE}.on` : `${OBSERVE}.off`)}
      </StatusIndicator>
    );
  }
  const target = confirming ?? current;
  const key = target.observed ? "disable" : "enable";
  return (
    <>
      <Field
        label={i18n.t(`${OBSERVE}.label`)}
        description={i18n.t(current.observed ? `${OBSERVE}.onDescription` : `${OBSERVE}.offDescription`)}
        orientation="horizontal"
        controlPlacement="start"
      >
        <Switch ref={switchRef} checked={current.observed} onCheckedChange={() => setConfirming(current)} />
      </Field>
      <AlertDialog
        open={confirming !== undefined}
        onOpenChange={(next) => {
          if (change.isPending) return;
          change.reset();
          if (!next) setConfirming(undefined);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            switchRef.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{i18n.t(`${OBSERVE}.${key}Title`, { name: target.name })}</AlertDialogTitle>
            <AlertDialogDescription>{i18n.t(`${OBSERVE}.${key}Description`)}</AlertDialogDescription>
          </AlertDialogHeader>
          {change.isError ? (
            <Alert tone="danger" role="alert" title={i18n.t(`${OBSERVE}.failedTitle`)}>
              {i18n.t(refusalKeyOf(change.error))}
            </Alert>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={change.isPending}>{i18n.t(`${OBSERVE}.cancel`)}</AlertDialogCancel>
            <Button
              variant={target.observed ? "primary" : "danger"}
              isLoading={change.isPending}
              onClick={() => change.mutate(target)}
            >
              {i18n.t(`${OBSERVE}.${key}Confirm`)}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
