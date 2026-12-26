/** The names of servers and virtual servers by id, as far as the session may read them. */
export interface IAuditNames {
  /** The name of a server, "…" while the names are read, `undefined` when the session cannot read it. */
  readonly server: (id: string) => string | undefined;
  /** The name of a virtual server, "…" while the names are read, `undefined` when the session cannot read it. */
  readonly virtualServer: (id: string) => string | undefined;
  /** The servers the session may read, for the filters. */
  readonly servers: readonly { readonly id: string; readonly name: string }[];
  /** The virtual servers the session may read, for the filters. */
  readonly virtualServers: readonly { readonly id: string; readonly name: string }[];
}
