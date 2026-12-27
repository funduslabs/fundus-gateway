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
} from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { RequestReidentificationForm } from "./RequestReidentificationForm.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IRequestReidentificationDialogProps } from "../interfaces/IRequestReidentificationDialogProps.ts";

/** The most records a request cites. */
const MAX_CITED = 100;

/**
 * Above a list filtered by a pseudonym: asks who is behind it, citing the
 * calls of the pseudonym the list shows (at most 100).
 * @param props The pseudonym a list is filtered by, and the calls of it the list shows.
 * @returns The notice with the dialog that asks.
 */
export function RequestReidentificationDialog({
  pseudonym,
  auditRecordIds,
}: IRequestReidentificationDialogProps): ReactElement {
  const i18n = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const cited = auditRecordIds.slice(0, MAX_CITED);
  return (
    <Alert
      tone="info"
      title={i18n.t("pages.audit.request.pseudonymTitle")}
      actions={
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary">{i18n.t("pages.audit.request.open")}</Button>
          </DialogTrigger>
          <DialogContent closeLabel={i18n.t("pages.audit.request.cancel")}>
            <DialogHeader>
              <DialogTitle>{i18n.t("pages.audit.request.title")}</DialogTitle>
              <DialogDescription>{i18n.t("pages.audit.request.description")}</DialogDescription>
            </DialogHeader>
            <DialogBody className={STACK_CLASS}>
              <RequestReidentificationForm
                pseudonym={pseudonym}
                auditRecordIds={cited}
                onCancel={() => setIsOpen(false)}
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
