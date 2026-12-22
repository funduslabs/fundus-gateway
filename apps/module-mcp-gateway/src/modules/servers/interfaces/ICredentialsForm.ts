/** The values of the credentials form, as entered, and their setters. */
export interface ICredentialsForm {
  /** The reference of the chosen platform secret; `null` for none. */
  readonly reference: string | null;
  /** Chooses another platform secret. */
  readonly setReference: (reference: string | null) => void;
  /** How the credential is sent. */
  readonly injection: "authorization_bearer" | "header";
  /** Changes how the credential is sent. */
  readonly setInjection: (injection: "authorization_bearer" | "header") => void;
  /** The name of the header the credential is sent in. */
  readonly headerName: string;
  /** Changes the name of the header. */
  readonly setHeaderName: (headerName: string) => void;
  /** Whether the form was submitted once, after which its errors show. */
  readonly isSubmitted: boolean;
  /** Marks the form as submitted. */
  readonly setIsSubmitted: (isSubmitted: boolean) => void;
}
