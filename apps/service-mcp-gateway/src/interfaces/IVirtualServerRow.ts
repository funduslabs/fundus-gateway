import type { InferSelectModel } from "drizzle-orm";
import type { virtualServersServer } from "../tables/virtualServersServer.ts";

/** A row of `virtual_servers_server`. */
export interface IVirtualServerRow extends InferSelectModel<typeof virtualServersServer> {}
