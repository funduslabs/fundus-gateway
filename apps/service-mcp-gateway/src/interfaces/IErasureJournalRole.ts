/** What `assertErasureJournal` reads of the erasure journal's application role and table. */
export interface IErasureJournalRole {
  /** The application role. */
  readonly name: string;
  /** The database the role is connected to. */
  readonly database: string;
  /** The journal table's OID as text, `null` when the role does not reach it. */
  readonly table: string | null;
  /** Whether the role is or belongs to a superuser or a `BYPASSRLS` role. */
  readonly isPrivileged: boolean;
  /** Whether the database holds the gateway's schema `mcp_gateway`. */
  readonly isInGatewayDatabase: boolean;
  /** Whether the role owns the table. */
  readonly isTableOwner: boolean;
  /** Whether the role may `select` on the table. */
  readonly canSelect: boolean;
  /** Whether the role may `insert` into the table. */
  readonly canInsert: boolean;
  /** Whether the role may `delete` from the table. */
  readonly canDelete: boolean;
  /** Whether row-level security is enabled on the table. */
  readonly isEnabled: boolean;
  /** Whether row-level security is forced on the table. */
  readonly isForced: boolean;
  /** The table's policies, each as `using / with check`. */
  readonly policies: readonly string[];
}
