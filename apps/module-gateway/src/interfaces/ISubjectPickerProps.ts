import type { ReactNode } from "react";
import type { ISubject } from "./ISubject.ts";
import type { ISubjectType } from "./ISubjectType.ts";

/** The picker's legend, the kinds it offers, the chosen subject and its error. */
export interface ISubjectPickerProps {
  /** The legend of the picker. */
  readonly legend: ReactNode;
  /** The kinds to choose from, in order; the first is chosen at first. */
  readonly types: readonly ISubjectType[];
  /** The chosen subject, `undefined` until one is chosen. */
  readonly value: ISubject | undefined;
  /** Called with the chosen subject, or `undefined` when the choice is dropped. */
  readonly onChange: (subject: ISubject | undefined) => void;
  /** Shown when the form was submitted without a subject. */
  readonly error?: ReactNode;
}
