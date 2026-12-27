import type { InferSelectModel } from "drizzle-orm";
import type { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/** A row of `reidentifications_request`. */
export interface IReidentificationRow extends InferSelectModel<typeof reidentificationsRequest> {}
