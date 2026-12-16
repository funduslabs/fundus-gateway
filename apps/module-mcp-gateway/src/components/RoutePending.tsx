import { Spinner } from "@fundusstack/ui";
import { useI18n } from "../hooks/useI18n.ts";

/**
 * Shown while a page's code loads.
 * @returns A spinner.
 */
export function RoutePending() {
  const i18n = useI18n();
  return <Spinner label={i18n.t("console.loading")} />;
}
