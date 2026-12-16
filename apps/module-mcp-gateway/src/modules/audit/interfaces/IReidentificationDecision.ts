import type { FormEvent } from "react";
import type { useDecideReidentification } from "../hooks/useDecideReidentification.ts";
import type { ReidentificationOutcome } from "./ReidentificationOutcome.ts";

/** The state of the second person's decision: the outcome whose dialog is open, the comment and the request that decides. */
export interface IReidentificationDecision {
  /** The outcome whose dialog is open, or `undefined` while it is closed. */
  readonly outcome: ReidentificationOutcome | undefined;
  /** Opens the dialog of an outcome, or closes it with `undefined`. */
  readonly setOutcome: (outcome: ReidentificationOutcome | undefined) => void;
  /** The comment as entered. */
  readonly comment: string;
  /** Changes the comment. */
  readonly setComment: (comment: string) => void;
  /** The error of the comment, once the form was submitted without one. */
  readonly commentError: string | undefined;
  /** The request that decides the re-identification. */
  readonly decide: ReturnType<typeof useDecideReidentification>;
  /** Opens the dialog of an outcome. */
  readonly open: (outcome: ReidentificationOutcome) => void;
  /** Submits the form of the dialog. */
  readonly submit: (event: FormEvent) => void;
}
