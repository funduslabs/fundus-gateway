import { usePlatform, useUsageFlow } from "@fundusstack/module-sdk";
import { Button, Fieldset, RadioGroup, RadioGroupItem, Text } from "@fundusstack/module-sdk/components";
import { stopPermission } from "../constants/stopPermission.ts";
import { useI18n } from "../hooks/useI18n.ts";
import { useReasonDialog } from "../hooks/useReasonDialog.ts";
import { useStopChoice } from "../hooks/useStopChoice.ts";
import { useTriggerKillSwitch } from "../hooks/useTriggerKillSwitch.ts";
import type { IStopChoice } from "../interfaces/IStopChoice.ts";
import type { IStopTarget } from "../interfaces/IStopTarget.ts";
import { stopTriggerOf } from "../services/stopTriggerOf.ts";
import { triggerRefusalKeyOf } from "../services/triggerRefusalKeyOf.ts";
import { KillSwitchDialog } from "./KillSwitchDialog.tsx";
import { SubjectPicker } from "./SubjectPicker.tsx";
import { TargetChoice } from "./TargetChoice.tsx";
import type { ReactElement, ReactNode } from "react";

/** Texts of `pages.killSwitches.stop`. */
const STOP = "pages.killSwitches.stop";

/** The kinds of target the dialog offers, in its order. */
const SCOPES = ["person", "server", "tool"] as const satisfies readonly IStopTarget["scope"][];

/**
 * The global "stop" entry: picks a server, a tool or a person and stops it
 * with a reason. Servers and tools are offered while they are approved;
 * persons are users and service accounts of the organisation.
 * @returns The button and its dialog, or nothing without the permission.
 */
export function StopAnythingButton(): ReactElement | null {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const dialog = useReasonDialog();
  const choice = useStopChoice();
  const flow = useUsageFlow({ flow: "use_kill_switch", isOpen: dialog.isOpen });
  const trigger = useTriggerKillSwitch(flow, () => dialog.setIsOpen(false));
  if (!granted.has(stopPermission)) return null;
  const target = stopTriggerOf(choice, dialog.reason);
  return (
    <KillSwitchDialog
      dialog={dialog}
      request={trigger}
      texts={STOP}
      refusalKeyOf={triggerRefusalKeyOf}
      trigger={<Button variant="danger">{i18n.fixed(`${STOP}.openAny`)}</Button>}
      title={i18n.fixed(`${STOP}.anyTitle`)}
      description={i18n.fixed(`${STOP}.anyDescription`)}
      confirmVariant="danger"
      isReady={target !== undefined}
      onInvalid={() => flow.fail()}
      onConfirm={() => {
        if (target !== undefined) trigger.mutate(target);
      }}
      onReset={() => choice.changeScope("person")}
    >
      <StopAnythingButtonScope scope={choice.scope} onChange={choice.changeScope} />
      <StopAnythingButtonTarget
        choice={choice}
        error={dialog.isSubmitted && target === undefined ? i18n.fixed(`${STOP}.targetRequired`) : undefined}
      />
      <Text tone="muted">{i18n.fixed(`${STOP}.effect_${choice.scope}`)}</Text>
    </KillSwitchDialog>
  );
}

/** The kind of target to stop: a person, a server or a tool. */
function StopAnythingButtonScope({
  scope,
  onChange,
}: {
  readonly scope: IStopTarget["scope"];
  readonly onChange: (scope: IStopTarget["scope"]) => void;
}) {
  const i18n = useI18n();
  return (
    <Fieldset legend={i18n.t(`${STOP}.scope`)} aria-label={i18n.t(`${STOP}.scope`)}>
      <RadioGroup
        aria-label={i18n.t(`${STOP}.scope`)}
        orientation="horizontal"
        value={scope}
        onValueChange={(value) => {
          const chosen = SCOPES.find((offered) => offered === value);
          if (chosen !== undefined) onChange(chosen);
        }}
      >
        {SCOPES.map((value) => (
          <RadioGroupItem key={value} value={value} label={i18n.fixed(`${STOP}.scope_${value}`)} />
        ))}
      </RadioGroup>
    </Fieldset>
  );
}

/** The person, server or tool to stop, by the kind chosen. */
function StopAnythingButtonTarget({
  choice,
  error,
}: {
  readonly choice: IStopChoice;
  readonly error: ReactNode;
}) {
  const i18n = useI18n();
  return choice.scope === "person" ? (
    <SubjectPicker
      legend={i18n.fixed(`${STOP}.person`)}
      types={["user", "service_account"]}
      value={choice.person}
      onChange={choice.setPerson}
      error={error}
    />
  ) : (
    <TargetChoice scope={choice.scope} value={choice.chosen} onChange={choice.setChosen} error={error} />
  );
}
