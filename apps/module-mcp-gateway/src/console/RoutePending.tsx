import { usePlatform } from "@funduslabs/module-sdk";
import { Spinner } from "@funduslabs/ui";

/** Shown while a page's code loads. */
export function RoutePending() {
  const { i18n } = usePlatform();
  return <Spinner label={i18n.t("console.loading")} />;
}
