import type { SQL } from "drizzle-orm";

/** One sort field of a keyset page: its SQL expression, direction and the cursor's value for it. */
export interface IKeysetField {
  /** The sorted expression. */
  readonly column: SQL;
  /** The order of the field. */
  readonly direction: "ascending" | "descending";
  /** The value of the cursor's row, as SQL or a parameter. */
  readonly value: unknown;
}
