import type { IVersionedSettings } from "@fundusstack/mcp-gateway-sdk";
import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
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
import { type ReactElement, type RefObject, useRef, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useChangeSecondApprover } from "../hooks/useChangeSecondApprover.ts";
import type { ISecondApproverSwitchProps } from "../interfaces/ISecondApproverSwitchProps.ts";

/** Texts of `pages.settings.secondApprover`. */
const RULE = "pages.settings.secondApprover";

/** The message of a refused switch, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (apiErrorOf(error)?.status === 412) return `${RULE}.errorChanged`;
  if (apiErrorOf(error)?.status === 403) return `${RULE}.errorForbidden`;
  return `${RULE}.errorUnknown`;
}

/**
 * The rule that nobody approves their own server, switched after a
 * confirmation that says what changes; without the permission only whether
 * it is on.
 * @param props The settings, at the version the switch shows, and whether the session may change them.
 * @returns The switch, or whether the rule is on.
 */
export function SecondApproverSwitch({ settings, canChange }: ISecondApproverSwitchProps): ReactElement {
  const i18n = useI18n();
  // The version the confirmation was opened for: a change meanwhile is refused (`412`).
  const [confirming, setConfirming] = useState<IVersionedSettings | undefined>(undefined);
  // The confirmation has no trigger of its own: closing it gives the focus back to the switch.
  const switchRef = useRef<HTMLButtonElement>(null);
  const state = settings.isSecondApproverRequired ? "on" : "off";
  if (!canChange) {
    return (
      <StatusIndicator tone={settings.isSecondApproverRequired ? "success" : "neutral"}>
        {i18n.t(`${RULE}.${state}`)}
      </StatusIndicator>
    );
  }
  return (
    <>
      <Field
        label={i18n.t(`${RULE}.label`)}
        description={i18n.t(`${RULE}.${state}Description`)}
        orientation="horizontal"
        controlPlacement="start"
      >
        <Switch
          ref={switchRef}
          checked={settings.isSecondApproverRequired}
          onCheckedChange={() => setConfirming(settings)}
        />
      </Field>
      <SecondApproverDialog
        target={confirming ?? settings}
        isConfirming={confirming !== undefined}
        onClose={() => setConfirming(undefined)}
        switchRef={switchRef}
      />
    </>
  );
}

/** The confirmation of a switch of the rule, for the version of the settings it was opened for. */
function SecondApproverDialog({
  target,
  isConfirming,
  onClose,
  switchRef,
}: {
  readonly target: IVersionedSettings;
  readonly isConfirming: boolean;
  readonly onClose: () => void;
  readonly switchRef: RefObject<HTMLButtonElement | null>;
}) {
  const change = useChangeSecondApprover(onClose);
  return (
    <AlertDialog
      open={isConfirming}
      onOpenChange={(next) => {
        if (change.isPending) return;
        change.reset();
        if (!next) onClose();
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          switchRef.current?.focus();
        }}
      >
        <SecondApproverDialogBody target={target} change={change} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The confirmation's title, what changes, why the last switch was refused, and its buttons. */
function SecondApproverDialogBody({
  target,
  change,
}: {
  readonly target: IVersionedSettings;
  readonly change: ReturnType<typeof useChangeSecondApprover>;
}) {
  const i18n = useI18n();
  const key = target.isSecondApproverRequired ? "disable" : "enable";
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18n.t(`${RULE}.${key}Title`)}</AlertDialogTitle>
        <AlertDialogDescription>{i18n.t(`${RULE}.${key}Description`)}</AlertDialogDescription>
      </AlertDialogHeader>
      {change.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${RULE}.failedTitle`)}>
          {i18n.t(refusalKeyOf(change.error))}
        </Alert>
      ) : null}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={change.isPending}>{i18n.t(`${RULE}.cancel`)}</AlertDialogCancel>
        <Button
          variant={target.isSecondApproverRequired ? "danger" : "primary"}
          isLoading={change.isPending}
          onClick={() => change.mutate(target)}
        >
          {i18n.t(`${RULE}.${key}Confirm`)}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
