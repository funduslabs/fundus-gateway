import type { InferSelectModel } from "drizzle-orm";
import type { serversTool } from "../tables/serversTool.ts";

/** A row of `servers_tool`. */
export interface IToolRow extends InferSelectModel<typeof serversTool> {}
