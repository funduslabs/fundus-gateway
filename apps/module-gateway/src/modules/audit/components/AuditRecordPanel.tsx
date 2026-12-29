import { Sheet, SheetContent } from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { MaskedTexts } from "../../../providers/MaskedTexts.tsx";
import type { IAuditRecordPanelProps } from "../interfaces/IAuditRecordPanelProps.ts";
import { focusAfterPanel } from "../services/focusAfterPanel.ts";
import { AuditRecordDetail } from "./AuditRecordDetail.tsx";

/**
 * The details of one call beside the list: "why was this blocked?" (the
 * rule that applied and the next step, with links for who may take it),
 * what was called by whom and how it ended, and for who may re-identify
 * the request to learn who is behind the pseudonym.
 * @param props The record whose details are open, the explorer's state and how to close the panel.
 * @returns The panel.
 */
export function AuditRecordPanel({
  recordId,
  search,
  setSearch,
  names,
  onClose,
}: IAuditRecordPanelProps): ReactElement {
  const i18n = useI18n();
  // The record last shown, whose link in the list gets the focus back when the panel closes.
  const [shown, setShown] = useState(recordId);
  if (recordId !== undefined && recordId !== shown) setShown(recordId);
  return (
    <Sheet open={recordId !== undefined} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        closeLabel={i18n.t("pages.audit.detail.close")}
        onCloseAutoFocus={(event) => {
          // The panel opens from a link of the list, not from a trigger Radix knows.
          event.preventDefault();
          focusAfterPanel(shown);
        }}
      >
        {recordId === undefined ? null : (
          <MaskedTexts>
            <AuditRecordDetail recordId={recordId} search={search} setSearch={setSearch} names={names} />
          </MaskedTexts>
        )}
      </SheetContent>
    </Sheet>
  );
}
