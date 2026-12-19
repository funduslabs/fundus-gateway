/** What a stored secret is bound to: its tenant, whose data key encrypts it, and the row that holds it. */
export interface IStoredSecretArgs {
  /** The tenant of the secret. */
  readonly tenantId: string;
  /**
   * The row and anything else the ciphertext is bound to, such as
   * `{ record: "servers_server", id, url }`; the tenant is added. Not stored:
   * decryption needs the same entries.
   */
  readonly associatedData: Readonly<Record<string, string>>;
}
