import { and, eq, gt, lt, or, type SQL } from "drizzle-orm";
import type { IKeysetField } from "../interfaces/IKeysetField.ts";

/**
 * The condition of keyset pagination: rows after the cursor in the order of
 * the fields, the last of which must be unique (the id). For `(a, b)` it is
 * `a > va or (a = va and b > vb)`, with `<` for descending fields.
 *
 * @param fields - The sort fields in order, each with its column, the cursor's value and its direction.
 * @returns The condition, or undefined without fields.
 */
export function keysetCondition(fields: readonly IKeysetField[]): SQL | undefined {
  return or(
    ...fields.map((field, index) =>
      and(
        ...fields.slice(0, index).map((earlier) => eq(earlier.column, earlier.value)),
        field.direction === "ascending" ? gt(field.column, field.value) : lt(field.column, field.value),
      ),
    ),
  );
}
