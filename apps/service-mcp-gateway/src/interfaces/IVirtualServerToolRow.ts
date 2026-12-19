import type { InferSelectModel } from "drizzle-orm";
import type { virtualServersTool } from "../tables/virtualServersTool.ts";

/** A row of `virtual_servers_tool`. */
export interface IVirtualServerToolRow extends InferSelectModel<typeof virtualServersTool> {}
