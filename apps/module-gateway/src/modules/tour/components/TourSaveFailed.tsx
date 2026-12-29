import { Alert } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourPartProps } from "../interfaces/ITourPartProps.ts";

/**
 * Says that the last way on could not be stored; the buttons try again.
 * @param props The tour.
 * @returns The alert, or nothing.
 */
export function TourSaveFailed({ controls }: ITourPartProps): ReactElement | null {
  const i18n = useI18n();
  if (!controls.hasFailed) return null;
  return (
    <Alert tone="danger" role="alert">
      {i18n.fixed("tour.saveFailed")}
    </Alert>
  );
}
