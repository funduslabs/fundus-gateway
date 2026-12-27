import type { InferSelectModel } from "drizzle-orm";
import type { connectionsConnection } from "../tables/connectionsConnection.ts";

/** A row of `connections_connection`. */
export interface IConnectionRow extends InferSelectModel<typeof connectionsConnection> {}
