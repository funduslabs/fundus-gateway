import type { ISubject } from "./ISubject.ts";

/** The search, the chosen subject, and what to call when it changes. */
export interface IDirectoryMatchesProps {
  /** The search, at least `MIN_SEARCH` characters. */
  readonly query: string;
  /** The chosen subject. */
  readonly value: ISubject | undefined;
  /** Called with the chosen subject. */
  readonly onChange: (subject: ISubject | undefined) => void;
}
