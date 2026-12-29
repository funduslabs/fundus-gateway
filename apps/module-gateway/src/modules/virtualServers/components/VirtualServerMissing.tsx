import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import { Alert, Button, EmptyState, NavigationIcon } from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ReactElement } from "react";

/**
 * Shown when a virtual server cannot be read: missing (or not readable,
 * which the gateway answers the same way, `404`) or the gateway failed.
 * @param props The error of the read.
 * @returns What happened, with a way back to the list.
 */
export function VirtualServerMissing({ error }: { readonly error: unknown }): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <Link to={path(consoleAreas.virtualServers)}>{i18n.fixed("pages.virtualServers.detail.back")}</Link>
    </Button>
  );
  const refusal = apiErrorOf(error);
  if (refusal?.status === 404 || refusal?.code === "bad_request") {
    return (
      <EmptyState
        icon={<NavigationIcon name="layers" />}
        title={i18n.fixed("pages.virtualServers.detail.notFoundTitle")}
        description={i18n.fixed("pages.virtualServers.detail.notFoundDescription")}
        actions={back}
      />
    );
  }
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed("pages.virtualServers.detail.loadFailedTitle")}
      actions={back}
    >
      {i18n.fixed("pages.virtualServers.loadFailedDescription")}
    </Alert>
  );
}
