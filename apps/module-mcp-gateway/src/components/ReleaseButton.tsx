import type { KillSwitch } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import { Button, Text } from "@fundusstack/ui";
import type { ReactNode } from "react";
import { stopPermission } from "../constants/stopPermission.ts";
import { useI18n } from "../hooks/useI18n.ts";
import { useReasonDialog } from "../hooks/useReasonDialog.ts";
import { useReleaseKillSwitch } from "../hooks/useReleaseKillSwitch.ts";
import { isFundusError } from "../services/isFundusError.ts";
import { KillSwitchDialog } from "./KillSwitchDialog.tsx";

/** Texts of `pages.killSwitches.release`. */
const RELEASE = "pages.killSwitches.release";

/** The message of a refused release, naming the next step. */
function releaseRefusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.code === "kill_switch_released") return `${RELEASE}.errorReleased`;
  if (isFundusError(error) && error.code === "relationships_not_applied") return `${RELEASE}.errorNotApplied`;
  if (isFundusError(error) && error.status === 404) return `${RELEASE}.errorForbidden`;
  return `${RELEASE}.errorUnknown`;
}

/**
 * Lifts a kill switch with a required reason; it stops its target until
 * the gateway confirmed the release everywhere. A kill switch left
 * `releasing` is released again from here.
 * @param props The kill switch, and the name of what it stops.
 * @returns The button and its dialog, or nothing without the permission or once released.
 */
export function ReleaseButton({
  killSwitch,
  name,
}: {
  readonly killSwitch: KillSwitch;
  readonly name: ReactNode;
}) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const dialog = useReasonDialog();
  const release = useReleaseKillSwitch({
    killSwitchId: killSwitch.id,
    reason: dialog.reason,
    onReleased: () => dialog.setOpen(false),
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
          {i18n.t(killSwitch.status === "releasing" ? `${RELEASE}.openAgain` : `${RELEASE}.open`)}
        </Button>
      }
      title={i18n.t(`${RELEASE}.title`)}
      description={i18n.t(`${RELEASE}.description`, { reason: killSwitch.reason })}
      confirmVariant="primary"
      onConfirm={() => release.mutate()}
    >
      <Text>{name}</Text>
    </KillSwitchDialog>
  );
}
