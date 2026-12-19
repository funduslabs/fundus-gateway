import type { ISubject } from "../../../interfaces/ISubject.ts";

/** Who a grant dialog has chosen, and whether it was submitted. */
export interface IGranteeChoice {
  /** Who receives the access. */
  readonly subject: ISubject | undefined;
  /** Changes who receives the access. */
  readonly setSubject: (subject: ISubject | undefined) => void;
  /** Whether a team grant reaches the members of its subteams too. */
  readonly shouldIncludeSubteams: boolean;
  /** Changes whether a team grant reaches the members of its subteams. */
  readonly setShouldIncludeSubteams: (shouldIncludeSubteams: boolean) => void;
  /** Whether the form was submitted; only then is a missing subject an error. */
  readonly isSubmitted: boolean;
  /** Marks the form as submitted, or not. */
  readonly setIsSubmitted: (isSubmitted: boolean) => void;
  /** Chooses nobody again. */
  readonly clear: () => void;
}
