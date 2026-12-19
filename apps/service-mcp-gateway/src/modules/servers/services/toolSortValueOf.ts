import type { ToolRow } from "../../../interfaces/ToolRow.ts";

/** The cursor value of a tool for a sort field of `listServerTools`. */
export function toolSortValueOf(row: ToolRow, field: string): string {
  return field === "name" ? row.name : row.id;
}
