import { Alert, Button, EmptyState, NavigationIcon } from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import type { IServerMissingProps } from "../interfaces/IServerMissingProps.ts";
import type { ReactElement } from "react";

/** Texts of `pages.servers.detail`. */
const DETAIL = "pages.servers.detail";

/**
 * Shown when a server cannot be read: missing (or not readable, which the
 * gateway answers the same way, `404`) or the gateway failed.
 * @param props Why the server cannot be read.
 * @returns The empty state or the alert, with the way back to the servers.
 */
export function ServerMissing({ error }: IServerMissingProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <Link to={path(consoleAreas.servers)}>{i18n.fixed(`${DETAIL}.back`)}</Link>
    </Button>
  );
  const refusal = apiErrorOf(error);
  if (refusal?.status === 404 || refusal?.code === "bad_request") {
    return (
      <EmptyState
        icon={<NavigationIcon name="server" />}
        title={i18n.fixed(`${DETAIL}.notFoundTitle`)}
        description={i18n.fixed(`${DETAIL}.notFoundDescription`)}
        actions={back}
      />
    );
  }
  return (
    <Alert tone="danger" role="alert" title={i18n.fixed(`${DETAIL}.loadFailedTitle`)} actions={back}>
      {i18n.fixed("pages.servers.loadFailedDescription")}
    </Alert>
  );
}
