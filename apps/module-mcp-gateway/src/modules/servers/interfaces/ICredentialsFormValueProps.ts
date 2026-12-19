import type { ICredentialsForm } from "./ICredentialsForm.ts";

/** The values of the credentials form, and which value it takes. */
export interface ICredentialsFormValueProps {
  /** The values of the form and their setters. */
  readonly form: ICredentialsForm;
  /** Whether the form stores a secret instead of setting a secret reference. */
  readonly isStored: boolean;
}
