import type { SubjectType } from "./SubjectType.ts";

/** A user, team or service account of the organisation, as grants and kill switches name them. */
export interface Subject {
  /** The kind of subject. */
  readonly type: SubjectType;
  /** Its id in the platform's directory. */
  readonly id: string;
}
