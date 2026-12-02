import { isFundusError } from "@funduslabs/core";
import { usePlatform } from "@funduslabs/module-sdk";
import { Alert, Button, EmptyState, NavigationIcon } from "@funduslabs/ui";
import { Link } from "@tanstack/react-router";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { useConsolePath } from "../../console/useConsolePath.ts";

/**
 * Shown when a virtual server cannot be read: missing (or not readable,
 * which the gateway answers the same way, `404`) or the gateway failed.
 */
export function VirtualServerMissing({ error }: { readonly error: unknown }) {
  const { i18n } = usePlatform();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <Link to={path(consoleAreas.virtualServers)}>{i18n.t("pages.virtualServers.detail.back")}</Link>
    </Button>
  );
  if (isFundusError(error) && (error.status === 404 || error.code === "bad_request")) {
    return (
      <EmptyState
        icon={<NavigationIcon name="layers" />}
        title={i18n.t("pages.virtualServers.detail.notFoundTitle")}
        description={i18n.t("pages.virtualServers.detail.notFoundDescription")}
        actions={back}
      />
    );
  }
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.t("pages.virtualServers.detail.loadFailedTitle")}
      actions={back}
    >
      {i18n.t("pages.virtualServers.loadFailedDescription")}
    </Alert>
  );
}
