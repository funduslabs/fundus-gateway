import type { ISubject } from "./ISubject.ts";
import type { ISubjectType } from "./ISubjectType.ts";

/** The kind of subject to choose, the chosen subject, and what to call when it changes. */
export interface ISubjectChoiceProps {
  /** The kind of subject. */
  readonly type: ISubjectType;
  /** The chosen subject, `undefined` until one is chosen. */
  readonly value: ISubject | undefined;
  /** Called with the chosen subject, or `undefined` when the choice is dropped. */
  readonly onChange: (subject: ISubject | undefined) => void;
}
