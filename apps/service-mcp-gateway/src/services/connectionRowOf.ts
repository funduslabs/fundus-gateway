/**
 * The associated data a connection's tokens are bound to (`@fundusstack/server-sdk/secrets`): this table and the row.
 *
 * @param connectionId - The ID of the `connections_connection` row.
 * @returns The table name and the row's ID.
 */
export function connectionRowOf(connectionId: string): { readonly record: string; readonly id: string } {
  return { record: "connections_connection", id: connectionId };
}
