import { usePlatform } from "@funduslabs/module-sdk";
import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@funduslabs/ui";
import { useState } from "react";
import { RequestReidentificationForm } from "./RequestReidentificationForm.tsx";

/** The most records a request cites. */
const MAX_CITED = 100;

export interface RequestReidentificationDialogProps {
  readonly pseudonym: string;
  /** The calls of the pseudonym the list shows. */
  readonly auditRecordIds: readonly string[];
}

/**
 * Above a list filtered by a pseudonym: asks who is behind it, citing the
 * calls of the pseudonym the list shows (at most 100).
 */
export function RequestReidentificationDialog({
  pseudonym,
  auditRecordIds,
}: RequestReidentificationDialogProps) {
  const { i18n } = usePlatform();
  const [open, setOpen] = useState(false);
  const cited = auditRecordIds.slice(0, MAX_CITED);
  return (
    <Alert
      tone="info"
      title={i18n.t("pages.audit.request.pseudonymTitle")}
      actions={
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary">{i18n.t("pages.audit.request.open")}</Button>
          </DialogTrigger>
          <DialogContent closeLabel={i18n.t("pages.audit.request.cancel")}>
            <DialogHeader>
              <DialogTitle>{i18n.t("pages.audit.request.title")}</DialogTitle>
              <DialogDescription>{i18n.t("pages.audit.request.description")}</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <RequestReidentificationForm
                pseudonym={pseudonym}
                auditRecordIds={cited}
                onCancel={() => setOpen(false)}
              />
            </DialogBody>
          </DialogContent>
        </Dialog>
      }
    >
      {i18n.t("pages.audit.request.pseudonymDescription", { count: cited.length })}
    </Alert>
  );
}
