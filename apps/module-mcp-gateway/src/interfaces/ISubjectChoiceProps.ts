import type { Subject } from "./Subject.ts";
import type { SubjectType } from "./SubjectType.ts";

/** The kind of subject to choose, the chosen subject, and what to call when it changes. */
export interface ISubjectChoiceProps {
  /** The kind of subject. */
  readonly type: SubjectType;
  /** The chosen subject, `undefined` until one is chosen. */
  readonly value: Subject | undefined;
  /** Called with the chosen subject, or `undefined` when the choice is dropped. */
  readonly onChange: (subject: Subject | undefined) => void;
}
