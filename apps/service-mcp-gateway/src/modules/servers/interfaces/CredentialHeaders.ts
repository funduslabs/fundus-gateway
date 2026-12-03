/** A server's credential as the headers of one upstream operation, and how to let go of it afterwards. */
export interface CredentialHeaders {
  /** The headers to send; they hold the value, so never log or store them. */
  readonly headers: Readonly<Record<string, string>>;
  /** Revokes a dynamic secret's lease once the operation is over (ADR 0029 §3); does nothing otherwise. Never throws. */
  release(): Promise<void>;
}
