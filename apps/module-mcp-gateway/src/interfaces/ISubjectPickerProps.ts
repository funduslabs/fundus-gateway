import type { Subject } from "./Subject.ts";
import type { SubjectType } from "./SubjectType.ts";

/** The picker's legend, the kinds it offers, the chosen subject and its error. */
export interface ISubjectPickerProps {
  /** The legend of the picker. */
  readonly legend: string;
  /** The kinds to choose from, in order; the first is chosen at first. */
  readonly types: readonly SubjectType[];
  /** The chosen subject, `undefined` until one is chosen. */
  readonly value: Subject | undefined;
  /** Called with the chosen subject, or `undefined` when the choice is dropped. */
  readonly onChange: (subject: Subject | undefined) => void;
  /** Shown when the form was submitted without a subject. */
  readonly error?: string | undefined;
}
