import type { IOAuthClientErrors } from "./IOAuthClientErrors.ts";
import type { IOAuthClientForm } from "./IOAuthClientForm.ts";

/** The form of a pre-registered OAuth client, for the field of its scopes. */
export interface IOAuthClientScopesProps {
  /** The form. */
  readonly form: IOAuthClientForm;
  /** The errors to show. */
  readonly errors: IOAuthClientErrors;
}
