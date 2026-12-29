import type { IVersionedSettings } from "@fundusstack/gateway-sdk";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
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
import { useConfirmation } from "../../../hooks/useConfirmation.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConfirmation } from "../../../interfaces/IConfirmation.ts";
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
  const confirmation = useConfirmation(settings);
  // The confirmation has no trigger of its own: closing it gives the focus back to the switch.
  const switchRef = useRef<HTMLButtonElement>(null);
  const state = settings.isSecondApproverRequired ? "on" : "off";
  if (!canChange) {
    return (
      <StatusIndicator tone={settings.isSecondApproverRequired ? "success" : "neutral"}>
        {i18n.fixed(`${RULE}.${state}`)}
      </StatusIndicator>
    );
  }
  return (
    <>
      <Field
        label={i18n.fixed(`${RULE}.label`)}
        description={i18n.fixed(`${RULE}.${state}Description`)}
        orientation="horizontal"
        controlPlacement="start"
      >
        <Switch
          ref={switchRef}
          checked={settings.isSecondApproverRequired}
          onCheckedChange={confirmation.open}
        />
      </Field>
      <SecondApproverDialog confirmation={confirmation} switchRef={switchRef} />
    </>
  );
}

/** The confirmation of a switch of the rule, for the version of the settings it was opened for. */
function SecondApproverDialog({
  confirmation,
  switchRef,
}: {
  readonly confirmation: IConfirmation<IVersionedSettings>;
  readonly switchRef: RefObject<HTMLButtonElement | null>;
}) {
  const change = useChangeSecondApprover(confirmation.close);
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
        <SecondApproverDialogBody confirmation={confirmation} change={change} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The confirmation's title, what changes, why the last switch was refused, and its buttons. */
function SecondApproverDialogBody({
  confirmation: { isOpen, target },
  change,
}: {
  readonly confirmation: IConfirmation<IVersionedSettings>;
  readonly change: ReturnType<typeof useChangeSecondApprover>;
}) {
  const i18n = useI18n();
  const key = target.isSecondApproverRequired ? "disable" : "enable";
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18n.fixed(`${RULE}.${key}Title`)}</AlertDialogTitle>
        <AlertDialogDescription>{i18n.fixed(`${RULE}.${key}Description`)}</AlertDialogDescription>
      </AlertDialogHeader>
      {change.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${RULE}.failedTitle`)}>
          {i18n.fixed(refusalKeyOf(change.error))}
        </Alert>
      ) : null}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={change.isPending}>{i18n.fixed(`${RULE}.cancel`)}</AlertDialogCancel>
        <Button
          variant={target.isSecondApproverRequired ? "danger" : "primary"}
          isLoading={change.isPending}
          onClick={() => {
            // The second click of a double click arrives while the dialog closes.
            if (isOpen) change.mutate(target);
          }}
        >
          {i18n.fixed(`${RULE}.${key}Confirm`)}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
