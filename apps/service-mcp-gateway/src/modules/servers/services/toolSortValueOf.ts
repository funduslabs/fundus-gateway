import type { IToolRow } from "../../../interfaces/IToolRow.ts";

/** The cursor value of a tool for a sort field of `listServerTools`. */
export function toolSortValueOf(row: IToolRow, field: string): string {
  return field === "name" ? row.name : row.id;
}
