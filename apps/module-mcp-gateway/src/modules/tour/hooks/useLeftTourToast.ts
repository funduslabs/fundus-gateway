import { usePlatform } from "@fundusstack/module-sdk";
import { useI18n } from "../../../hooks/useI18n.ts";

/**
 * Says after leaving the tour where it can be continued.
 * @returns The function that shows the toast.
 */
export function useLeftTourToast(): () => void {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  return () => notifications.toast({ title: i18n.t("tour.left"), tone: "info" });
}
