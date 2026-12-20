/** A server's credential as the headers of one upstream operation. */
export interface ICredentialHeaders {
  /** The headers to send; they hold the value, so never log or store them. */
  readonly headers: Readonly<Record<string, string>>;
}
