import { usePlatform } from "@fundusstack/module-sdk";
import { Button, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { stopPermission } from "../constants/stopPermission.ts";
import { useI18n } from "../hooks/useI18n.ts";
import { useReasonDialog } from "../hooks/useReasonDialog.ts";
import { useReleaseKillSwitch } from "../hooks/useReleaseKillSwitch.ts";
import type { IReleaseButtonProps } from "../interfaces/IReleaseButtonProps.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import { KillSwitchDialog } from "./KillSwitchDialog.tsx";

/** Texts of `pages.killSwitches.release`. */
const RELEASE = "pages.killSwitches.release";

/** The message of a refused release, naming the next step. */
function releaseRefusalKeyOf(error: unknown): string {
  if (apiErrorOf(error)?.code === "kill_switch_released") return `${RELEASE}.errorReleased`;
  if (apiErrorOf(error)?.code === "relationships_not_applied") return `${RELEASE}.errorNotApplied`;
  if (apiErrorOf(error)?.status === 404) return `${RELEASE}.errorForbidden`;
  return `${RELEASE}.errorUnknown`;
}

/**
 * Lifts a kill switch with a required reason; it stops its target until
 * the gateway confirmed the release everywhere. A kill switch left
 * `releasing` is released again from here.
 * @param props The kill switch, and the name of what it stops.
 * @returns The button and its dialog, or nothing without the permission or once released.
 */
export function ReleaseButton({ killSwitch, name }: IReleaseButtonProps): ReactElement | null {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const dialog = useReasonDialog();
  const release = useReleaseKillSwitch({
    killSwitchId: killSwitch.id,
    reason: dialog.reason,
    onReleased: () => dialog.setIsOpen(false),
  });
  if (!granted.has(stopPermission) || killSwitch.status === "released") return null;
  return (
    <KillSwitchDialog
      dialog={dialog}
      request={release}
      texts={RELEASE}
      refusalKeyOf={releaseRefusalKeyOf}
      trigger={
        <Button variant="secondary">
          {i18n.fixed(killSwitch.status === "releasing" ? `${RELEASE}.openAgain` : `${RELEASE}.open`)}
        </Button>
      }
      title={i18n.fixed(`${RELEASE}.title`)}
      description={i18n.t(`${RELEASE}.description`, { reason: killSwitch.reason })}
      confirmVariant="primary"
      onConfirm={() => release.mutate()}
    >
      <Text>{name}</Text>
    </KillSwitchDialog>
  );
}
