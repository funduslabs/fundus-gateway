import type { connectionsConnection } from "../tables/connectionsConnection.ts";

/** A row of `connections_connection`. */
export type ConnectionRow = typeof connectionsConnection.$inferSelect;
