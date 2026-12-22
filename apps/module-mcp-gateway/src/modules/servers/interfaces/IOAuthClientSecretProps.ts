import type { IOAuthClientErrors } from "./IOAuthClientErrors.ts";
import type { IOAuthClientForm } from "./IOAuthClientForm.ts";

/** The form of a pre-registered OAuth client, for the fields about its secret. */
export interface IOAuthClientSecretProps {
  /** The form. */
  readonly form: IOAuthClientForm;
  /** The errors to show. */
  readonly errors: IOAuthClientErrors;
  /** The prefix of the server, which names a new secret. */
  readonly prefix: string;
}
