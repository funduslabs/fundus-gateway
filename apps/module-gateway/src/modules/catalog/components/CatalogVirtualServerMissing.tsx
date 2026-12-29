import { Alert, Button, EmptyState, NavigationIcon } from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { apiErrorOf } from "@fundusstack/gateway-sdk/react";
import type { ReactElement } from "react";
import type { ICatalogVirtualServerMissingProps } from "../interfaces/ICatalogVirtualServerMissingProps.ts";

/** Texts of `pages.catalog.detail`. */
const DETAIL = "pages.catalog.detail";

/**
 * Shown when a virtual server of the catalog cannot be read: missing, or
 * offering the person nothing (the gateway answers both `404`), or the
 * gateway failed.
 * @param props Why the virtual server cannot be read, and how to try again.
 * @returns The notice with the way back.
 */
export function CatalogVirtualServerMissing({
  error,
  retry,
}: ICatalogVirtualServerMissingProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  const back = (
    <Button asChild variant="secondary">
      <Link to={path(consoleAreas.catalog)}>{i18n.fixed(`${DETAIL}.back`)}</Link>
    </Button>
  );
  const refusal = apiErrorOf(error);
  if (refusal?.status === 404 || refusal?.code === "bad_request") {
    return (
      <EmptyState
        icon={<NavigationIcon name="book-open" />}
        title={i18n.fixed(`${DETAIL}.notFoundTitle`)}
        description={i18n.fixed(`${DETAIL}.notFoundDescription`)}
        actions={back}
      />
    );
  }
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${DETAIL}.loadFailedTitle`)}
      actions={
        <>
          <Button variant="secondary" onClick={retry}>
            {i18n.fixed("pages.catalog.retry")}
          </Button>
          {back}
        </>
      }
    >
      {i18n.fixed("pages.catalog.loadFailedDescription")}
    </Alert>
  );
}
