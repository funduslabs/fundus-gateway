import type { InferSelectModel } from "drizzle-orm";
import type { serversServer } from "../tables/serversServer.ts";

/** A row of `servers_server`. */
export interface IServerRow extends InferSelectModel<typeof serversServer> {}
