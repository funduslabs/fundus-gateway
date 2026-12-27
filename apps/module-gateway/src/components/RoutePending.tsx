import { Spinner } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../hooks/useI18n.ts";

/**
 * Shown while a page's code loads.
 * @returns A spinner.
 */
export function RoutePending(): ReactElement {
  const i18n = useI18n();
  return <Spinner label={i18n.t("console.loading")} />;
}
