import type { Subject } from "../../../interfaces/Subject.ts";

/** The person or team whose direct grants are listed. */
export interface IDirectGrantsProps {
  /** The user, team or service account. */
  readonly subject: Subject;
}
