import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IVersionedServer } from "@fundusstack/gateway-sdk";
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
} from "@fundusstack/module-sdk/components";
import { type ReactElement, type RefObject, useRef } from "react";
import { useChangeObserveMode } from "../hooks/useChangeObserveMode.ts";
import { useConfirmation } from "../hooks/useConfirmation.ts";
import { useI18n } from "../hooks/useI18n.ts";
import type { IConfirmation } from "../interfaces/IConfirmation.ts";
import type { IObserveModeSwitchProps } from "../interfaces/IObserveModeSwitchProps.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";

/** Texts of `pages.access.observe`. */
const OBSERVE = "pages.access.observe";

/** The message of a refused switch, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (apiErrorOf(error)?.status === 412) return `${OBSERVE}.errorChanged`;
  if (apiErrorOf(error)?.status === 404) return `${OBSERVE}.errorForbidden`;
  return `${OBSERVE}.errorUnknown`;
}

/**
 * Observe mode of one server: calls without a
 * permission go through and are recorded as would-be denials, while
 * approval and every kill switch stay enforced. People who may approve
 * servers switch it after a confirmation that says what changes; anyone
 * else sees whether it is on.
 * @param props The server, at the version the switch shows.
 * @returns The switch, or whether observe mode is on.
 */
export function ObserveModeSwitch({ server: current }: IObserveModeSwitchProps): ReactElement {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  // The version the confirmation was opened for: a change meanwhile is refused (`412`).
  const confirmation = useConfirmation(current);
  // The confirmation has no trigger of its own: closing it gives the focus back to the switch.
  const switchRef = useRef<HTMLButtonElement>(null);
  if (!granted.has(PERMISSIONS.approveServers)) {
    return (
      <StatusIndicator tone={current.isObserved ? "warning" : "neutral"}>
        {i18n.fixed(current.isObserved ? `${OBSERVE}.on` : `${OBSERVE}.off`)}
      </StatusIndicator>
    );
  }
  return (
    <>
      <Field
        label={i18n.fixed(`${OBSERVE}.label`)}
        description={i18n.fixed(
          current.isObserved ? `${OBSERVE}.onDescription` : `${OBSERVE}.offDescription`,
        )}
        orientation="horizontal"
        controlPlacement="start"
      >
        <Switch ref={switchRef} checked={current.isObserved} onCheckedChange={confirmation.open} />
      </Field>
      <ObserveModeSwitchDialog confirmation={confirmation} switchRef={switchRef} />
    </>
  );
}

/** The confirmation of a switch of observe mode, for the version of the server it was opened for. */
function ObserveModeSwitchDialog({
  confirmation,
  switchRef,
}: {
  readonly confirmation: IConfirmation<IVersionedServer>;
  readonly switchRef: RefObject<HTMLButtonElement | null>;
}) {
  const change = useChangeObserveMode(confirmation.close);
  return (
    <AlertDialog
      open={confirmation.isOpen}
      onOpenChange={(next) => {
        if (change.isPending) return;
        change.reset();
        if (!next) confirmation.close();
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          switchRef.current?.focus();
        }}
      >
        <ObserveModeSwitchDialogBody confirmation={confirmation} change={change} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The confirmation's title, what changes, why the last switch was refused, and its buttons. */
function ObserveModeSwitchDialogBody({
  confirmation: { isOpen, target },
  change,
}: {
  readonly confirmation: IConfirmation<IVersionedServer>;
  readonly change: ReturnType<typeof useChangeObserveMode>;
}) {
  const i18n = useI18n();
  const key = target.isObserved ? "disable" : "enable";
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18n.t(`${OBSERVE}.${key}Title`, { name: target.name })}</AlertDialogTitle>
        <AlertDialogDescription>{i18n.fixed(`${OBSERVE}.${key}Description`)}</AlertDialogDescription>
      </AlertDialogHeader>
      {change.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${OBSERVE}.failedTitle`)}>
          {i18n.fixed(refusalKeyOf(change.error))}
        </Alert>
      ) : null}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={change.isPending}>{i18n.fixed(`${OBSERVE}.cancel`)}</AlertDialogCancel>
        <Button
          variant={target.isObserved ? "primary" : "danger"}
          isLoading={change.isPending}
          onClick={() => {
            // The second click of a double click arrives while the dialog closes.
            if (isOpen) change.mutate(target);
          }}
        >
          {i18n.fixed(`${OBSERVE}.${key}Confirm`)}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
