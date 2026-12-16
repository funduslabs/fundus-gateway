import { waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

/**
 * The rows of a table without its header.
 * @param table The table.
 * @returns The rows, once there is one.
 */
export async function rowsOf(table: HTMLElement): Promise<HTMLElement[]> {
  await waitFor(() => expect(within(table).queryAllByRole("row").length).toBeGreaterThan(1));
  return within(table).getAllByRole("row").slice(1);
}
