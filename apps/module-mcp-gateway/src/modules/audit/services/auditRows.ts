import { screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

/**
 * In tests, the rows of the explorer's table, without its header, once it shows any.
 * @returns The rows.
 */
export async function auditRows(): Promise<HTMLElement[]> {
  const table = await screen.findByRole("table", { name: "Calls through the gateway" });
  await waitFor(() => expect(within(table).queryAllByRole("row").length).toBeGreaterThan(1));
  return within(table).getAllByRole("row").slice(1);
}
