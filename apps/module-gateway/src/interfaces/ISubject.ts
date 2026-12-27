import type { ISubjectType } from "./ISubjectType.ts";

/** A user, team or service account of the organisation, as grants and kill switches name them. */
export interface ISubject {
  /** The kind of subject. */
  readonly type: ISubjectType;
  /** Its id in the platform's directory. */
  readonly id: string;
}
