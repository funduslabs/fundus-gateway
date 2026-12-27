import type { IKillSwitchTrigger } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import { Button, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { stopPermission } from "../constants/stopPermission.ts";
import { useI18n } from "../hooks/useI18n.ts";
import { useReasonDialog } from "../hooks/useReasonDialog.ts";
import { useTriggerKillSwitch } from "../hooks/useTriggerKillSwitch.ts";
import type { IStopButtonProps } from "../interfaces/IStopButtonProps.ts";
import type { IStopTarget } from "../interfaces/IStopTarget.ts";
import { triggerRefusalKeyOf } from "../services/triggerRefusalKeyOf.ts";
import { KillSwitchDialog } from "./KillSwitchDialog.tsx";
import { PrincipalName } from "./PrincipalName.tsx";
import { ReleaseButton } from "./ReleaseButton.tsx";

/** Texts of `pages.killSwitches.stop`. */
const STOP = "pages.killSwitches.stop";

/** The trigger of a target with a reason. */
function triggerOf(target: IStopTarget, reason: string): IKillSwitchTrigger {
  if (target.scope === "server") return { serverId: target.serverId, reason };
  if (target.scope === "tool") return { toolId: target.toolId, reason };
  return { person: target.person, reason };
}

/** The name of a target in a sentence. */
function TargetName({ target }: { readonly target: IStopTarget }) {
  return target.scope === "person" ? <PrincipalName principal={target.person} /> : <>{target.name}</>;
}

/**
 * The kill switch of one server, tool or person: "Stop" with a required
 * reason, or "Lift the stop" while one is in effect. Only people holding
 * `mcp-gateway.use_kill_switch` see it; the service enforces it.
 * @param props What the button stops, and the kill switch that stops it now.
 * @returns The button and its dialog, or nothing without the permission.
 */
export function StopButton({ target, inEffect }: IStopButtonProps): ReactElement | null {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const dialog = useReasonDialog();
  const trigger = useTriggerKillSwitch(() => dialog.setIsOpen(false));
  if (!granted.has(stopPermission)) return null;
  if (inEffect !== undefined)
    return <ReleaseButton killSwitch={inEffect} name={<TargetName target={target} />} />;
  return (
    <KillSwitchDialog
      dialog={dialog}
      request={trigger}
      texts={STOP}
      refusalKeyOf={triggerRefusalKeyOf}
      trigger={<Button variant="danger">{i18n.t(`${STOP}.open_${target.scope}`)}</Button>}
      title={i18n.t(`${STOP}.title_${target.scope}`, target.scope === "person" ? {} : { name: target.name })}
      description={i18n.t(`${STOP}.effect_${target.scope}`)}
      confirmVariant="danger"
      onConfirm={() => trigger.mutate(triggerOf(target, dialog.reason.trim()))}
    >
      {target.scope === "person" ? (
        <Text>
          {i18n.t(`${STOP}.scope_person`)}
          {i18n.t(`${STOP}.scopeSeparator`)}
          <TargetName target={target} />
        </Text>
      ) : null}
    </KillSwitchDialog>
  );
}
