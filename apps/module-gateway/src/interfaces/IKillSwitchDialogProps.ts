import type { ReactNode } from "react";
import type { IReasonDialog } from "./IReasonDialog.ts";

/** A dialog that stops or lifts a kill switch with a reason. */
export interface IKillSwitchDialogProps {
  /** The state of the dialog, from `useReasonDialog`. */
  readonly dialog: IReasonDialog;
  /** The request the dialog sends: whether it runs, whether and why it failed, and how to forget it. */
  readonly request: {
    /** Whether the request runs. */
    readonly isPending: boolean;
    /** Whether the request failed. */
    readonly isError: boolean;
    /** Why the request failed. */
    readonly error: unknown;
    /** Forgets the outcome of the request. */
    readonly reset: () => void;
  };
  /** The key of the dialog's texts `reason`, `reasonDescription`, `failedTitle` and `confirm`. */
  readonly texts: string;
  /** The key of the message of a refused request, naming the next step. */
  readonly refusalKeyOf: (error: unknown) => string;
  /** The button that opens the dialog. */
  readonly trigger: ReactNode;
  /** The title of the dialog. */
  readonly title: ReactNode;
  /** What the dialog does. */
  readonly description: ReactNode;
  /** The variant of the confirming button. */
  readonly confirmVariant: "danger" | "primary";
  /** Whether everything besides the reason is chosen; absent: yes. */
  readonly isReady?: boolean;
  /** Sends the request, once the form is complete. */
  readonly onConfirm: () => void;
  /** Called when the form is submitted before it is complete. */
  readonly onInvalid?: () => void;
  /** Empties the dialog's other fields whenever it opens or closes. */
  readonly onReset?: () => void;
  /** Shown above the reason. */
  readonly children?: ReactNode;
}
