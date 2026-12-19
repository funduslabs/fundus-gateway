import type { FormEvent } from "react";
import type { useGrantAccess } from "../hooks/useGrantAccess.ts";
import type { IGrantChoice } from "./IGrantChoice.ts";

/** The state of the grant dialog: whether it is open, what is chosen, and the request. */
export interface IGrantDialog extends IGrantChoice {
  /** Whether the dialog is open. */
  readonly isOpen: boolean;
  /** Opens or closes the dialog, emptying it; not while the request runs. */
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Empties and closes the dialog. */
  readonly cancel: () => void;
  /** The request that grants the access. */
  readonly grant: ReturnType<typeof useGrantAccess>;
  /** Sends the grant, once a subject is chosen. */
  readonly submit: (event: FormEvent) => void;
}
