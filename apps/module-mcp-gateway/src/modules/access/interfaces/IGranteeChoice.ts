import type { ISubject } from "../../../interfaces/ISubject.ts";

/** Who a grant dialog has chosen, and whether it was submitted. */
export interface IGranteeChoice {
  /** Who receives the access. */
  readonly subject: ISubject | undefined;
  /** Changes who receives the access. */
  readonly setSubject: (subject: ISubject | undefined) => void;
  /** Whether a team grant reaches the members of its subteams too. */
  readonly includeSubteams: boolean;
  /** Changes whether a team grant reaches the members of its subteams. */
  readonly setIncludeSubteams: (includeSubteams: boolean) => void;
  /** Whether the form was submitted; only then is a missing subject an error. */
  readonly submitted: boolean;
  /** Marks the form as submitted, or not. */
  readonly setSubmitted: (submitted: boolean) => void;
  /** Chooses nobody again. */
  readonly clear: () => void;
}
