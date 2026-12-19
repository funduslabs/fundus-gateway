import type { ISubject } from "../../../interfaces/ISubject.ts";

/** The person or team whose direct grants are listed. */
export interface IDirectGrantsProps {
  /** The user, team or service account. */
  readonly subject: ISubject;
}
