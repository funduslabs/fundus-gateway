import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
} from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IOAuthClientProps } from "../interfaces/IOAuthClientProps.ts";
import { oauthClientRemovalOf } from "../services/oauthClientRemovalOf.ts";

/** Texts of `pages.servers.credentials.oauth`. */
const OAUTH = "pages.servers.credentials.oauth";

/**
 * Removes the pre-registered OAuth client after a confirmation that says
 * what becomes of people's connections. The dialog closes once the request
 * is answered; the form behind it says when it was refused.
 * @param props The OAuth configuration and how it is saved.
 * @returns The button and its dialog.
 */
export function RemoveOAuthClient({ oauth, save }: Omit<IOAuthClientProps, "server">): ReactElement {
  const i18n = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const remove = () => save.mutate(oauthClientRemovalOf(oauth), { onSettled: () => setIsOpen(false) });
  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(next) => {
        // While the request runs the dialog stays as it is.
        if (!save.isPending) setIsOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="danger">{i18n.fixed(`${OAUTH}.remove`)}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{i18n.fixed(`${OAUTH}.removeTitle`)}</AlertDialogTitle>
          <AlertDialogDescription>{i18n.fixed(`${OAUTH}.removeDescription`)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={save.isPending}>
            {i18n.fixed(`${OAUTH}.removeCancel`)}
          </AlertDialogCancel>
          <Button variant="danger" isLoading={save.isPending} onClick={remove}>
            {i18n.fixed(`${OAUTH}.removeConfirm`)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
