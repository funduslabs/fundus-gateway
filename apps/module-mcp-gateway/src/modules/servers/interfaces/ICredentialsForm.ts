/** The values of the credentials form, as entered, and their setters. */
export interface ICredentialsForm {
  /** The secret reference, for a secret reference or a dynamic secret. */
  readonly reference: string;
  /** Changes the secret reference. */
  readonly setReference: (reference: string) => void;
  /** The secret to store, for a stored secret; it starts empty. */
  readonly secret: string;
  /** Changes the secret to store. */
  readonly setSecret: (secret: string) => void;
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
