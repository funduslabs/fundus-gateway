import { Spinner } from "@fundusstack/ui";
import { useI18n } from "../providers/i18n.tsx";

/** Shown while a page's code loads. */
export function RoutePending() {
  const i18n = useI18n();
  return <Spinner label={i18n.t("console.loading")} />;
}
