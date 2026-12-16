/**
 * The PostgreSQL setting that marks a transaction of the start that moves
 * connections from `connections.encryptionKeys` to the data keys, the only
 * code that reads the tenants of every connection and target. Set with `SET
 * LOCAL` semantics by `withConnectionKeyMoveTransaction`.
 */
export const connectionKeyMoveSetting = "app.connection_key_move";
