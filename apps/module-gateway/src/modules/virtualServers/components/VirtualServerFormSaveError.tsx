import { Alert } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IVirtualServerFormSaveErrorProps } from "../interfaces/IVirtualServerFormSaveErrorProps.ts";
import type { ReactElement } from "react";

/**
 * Why the last save failed, above the form; a taken URL name is shown at
 * its field instead.
 * @param props The form.
 * @returns The message, or nothing.
 */
export function VirtualServerFormSaveError({ form }: IVirtualServerFormSaveErrorProps): ReactElement | null {
  const i18n = useI18n();
  const { saveError } = form;
  if (saveError === undefined || saveError.isAboutSlug) return null;
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed("pages.virtualServers.form.saveFailedTitle")}
      tabIndex={-1}
      data-form-error
    >
      {i18n.fixed(saveError.key)}
    </Alert>
  );
}
