import type { FormEvent, RefObject } from "react";
import type { useDecideApproval } from "../hooks/useDecideApproval.ts";
import type { IApprovalOutcome } from "./IApprovalOutcome.ts";

/** The state of a decision: the outcome whose dialog is open, the reason and the request that decides. */
export interface IApprovalDecision {
  /** The outcome whose dialog is open, or `undefined` while it is closed. */
  readonly outcome: IApprovalOutcome | undefined;
  /** Opens the dialog of an outcome, or closes it with `undefined`. */
  readonly setOutcome: (outcome: IApprovalOutcome | undefined) => void;
  /** The button that opened the dialog, which gets the focus back when it closes (Radix restores it only to a trigger). */
  readonly opener: RefObject<HTMLButtonElement | null>;
  /** The reason as entered. */
  readonly reason: string;
  /** Changes the reason. */
  readonly setReason: (reason: string) => void;
  /** Whether the request's policy requires a reason for the outcome. */
  readonly isReasonRequired: boolean;
  /** The error of the reason, once the form was submitted without a required one. */
  readonly reasonError: string | undefined;
  /** The request that decides the approval. */
  readonly decide: ReturnType<typeof useDecideApproval>;
  /** Opens the dialog of an outcome from the button that was pressed. */
  readonly open: (outcome: IApprovalOutcome, button: HTMLButtonElement) => void;
  /** Submits the form of the dialog. */
  readonly submit: (event: FormEvent) => void;
}
