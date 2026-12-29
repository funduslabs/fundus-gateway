import { Alert, Button } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAccessLoadFailedProps } from "../interfaces/IAccessLoadFailedProps.ts";

/**
 * Says that a list of the access pages could not be read, with a button
 * that reads it again.
 * @param props The title, and how to read the list again.
 * @returns The alert.
 */
export function AccessLoadFailed({ title, onRetry }: IAccessLoadFailedProps): ReactElement {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={title}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed("pages.access.retry")}
        </Button>
      }
    >
      {i18n.fixed("pages.access.loadFailedDescription")}
    </Alert>
  );
}
