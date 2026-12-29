import { Button } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IPagerProps } from "../interfaces/IPagerProps.ts";
import type { ReactElement } from "react";

/**
 * "Previous page" and "Next page" below a list of the audit log or its
 * re-identifications.
 * @param props The cursors of a list read a page at a time.
 * @returns The navigation between the pages.
 */
export function Pager({ cursors, next, setCursors }: IPagerProps): ReactElement {
  const i18n = useI18n();
  return (
    <nav aria-label={i18n.t("pages.audit.pages")}>
      <Button
        variant="secondary"
        disabled={cursors.length === 1}
        onClick={() => setCursors((current) => current.slice(0, -1))}
      >
        {i18n.fixed("pages.audit.previousPage")}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={next === undefined}
        onClick={() => setCursors((current) => [...current, next])}
      >
        {i18n.fixed("pages.audit.nextPage")}
      </Button>
    </nav>
  );
}
