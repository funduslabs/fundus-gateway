/** The associated data a connection's tokens are bound to (`@funduslabs/secrets`): this table and the row. */
export function connectionRowOf(connectionId: string): { readonly record: string; readonly id: string } {
  return { record: "connections_connection", id: connectionId };
}
