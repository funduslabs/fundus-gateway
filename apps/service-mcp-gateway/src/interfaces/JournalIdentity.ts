/** Which erasure journal a connection reaches: its database and the oid of its table. */
export interface JournalIdentity {
  /** `current_database()`. */
  readonly database: string;
  /** The oid of `mcp_gateway_journal.audit_pseudonym_erasure`, as text. */
  readonly table: string;
}
