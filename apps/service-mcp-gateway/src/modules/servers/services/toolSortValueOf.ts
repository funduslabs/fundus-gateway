import type { IToolRow } from "../../../interfaces/IToolRow.ts";

/**
 * The cursor value of a tool for a sort field of `listServerTools`.
 *
 * @param row - The tool's row.
 * @param field - The sort field: `name`, or any other for the ID.
 * @returns The tool's upstream name or its ID.
 */
export function toolSortValueOf(row: IToolRow, field: string): string {
  return field === "name" ? row.name : row.id;
}
