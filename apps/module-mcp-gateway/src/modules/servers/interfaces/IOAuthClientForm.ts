import type { IOAuthClientValues } from "./IOAuthClientValues.ts";

/** The values of the form of a pre-registered OAuth client, and how they change. */
export interface IOAuthClientForm {
  /** The values as entered. */
  readonly values: IOAuthClientValues;
  /** Changes some of the values. */
  readonly change: (changed: Partial<IOAuthClientValues>) => void;
  /** Whether the form was submitted once, after which its errors show. */
  readonly isSubmitted: boolean;
  /** Marks the form as submitted. */
  readonly setIsSubmitted: (isSubmitted: boolean) => void;
}
