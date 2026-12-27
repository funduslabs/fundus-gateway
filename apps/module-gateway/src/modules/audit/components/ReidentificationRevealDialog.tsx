import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IReidentificationRevealDialogProps } from "../interfaces/IReidentificationRevealDialogProps.ts";
import { focusAfterReveal } from "../services/focusAfterReveal.ts";
import type { ReactElement } from "react";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * The confirmation of a reveal: it is recorded and shown once. The dialog
 * stays open until the answer arrives.
 * @param props The confirmation of a reveal: whether it is open, and the reveal it confirms.
 * @returns The dialog.
 */
export function ReidentificationRevealDialog({
  isOpen,
  setIsOpen,
  isPending,
  reveal,
}: IReidentificationRevealDialogProps): ReactElement {
  const i18n = useI18n();
  return (
    <AlertDialog open={isOpen} onOpenChange={(next) => (isPending ? undefined : setIsOpen(next))}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          // The dialog has no trigger Radix knows: back to the button, or to the identity once revealed.
          event.preventDefault();
          focusAfterReveal();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{i18n.t(`${DETAIL}.revealConfirmTitle`)}</AlertDialogTitle>
          <AlertDialogDescription>{i18n.t(`${DETAIL}.revealConfirmDescription`)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{i18n.t(`${DETAIL}.cancel`)}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              // The dialog stays open until the answer arrives.
              event.preventDefault();
              void reveal();
            }}
            disabled={isPending}
          >
            {i18n.t(`${DETAIL}.revealConfirm`)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
