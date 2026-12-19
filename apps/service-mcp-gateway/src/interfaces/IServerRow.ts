import type { serversServer } from "../tables/serversServer.ts";

/** A row of `servers_server`. */
export type IServerRow = typeof serversServer.$inferSelect;
