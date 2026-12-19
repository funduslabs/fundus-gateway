import type { SQL } from "drizzle-orm";

/** The `WHERE` part and the `ORDER BY` of one keyset page. */
export interface ISortConditions {
  /** Rows after the cursor; absent on the first page. */
  readonly after: SQL | undefined;
  /** The order of the page. */
  readonly orderBy: readonly SQL[];
}
