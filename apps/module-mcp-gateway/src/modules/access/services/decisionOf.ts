import { screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

/**
 * The decision a row of the tools table of a test shows for a tool, once checked.
 * @param tool The tool's name as clients see it.
 * @returns The text of the row's decision.
 */
export async function decisionOf(tool: string): Promise<string> {
  const table = await screen.findByRole("table", { name: "Tools they can call" });
  const row = (await within(table).findByText(tool)).closest("tr")!;
  await waitFor(() => expect(within(row).queryByText("Checking")).toBeNull());
  return row.lastElementChild!.textContent ?? "";
}
