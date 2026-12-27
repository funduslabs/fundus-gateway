import { expect } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";

/**
 * The decision the table "Tools they can call" shows for a tool, once checked.
 * @param page The test's page, with a person's access open.
 * @param tool The tool's name as clients see it.
 * @returns The text of the row's decision.
 */
export async function decisionOf(page: Page, tool: string): Promise<string> {
  const table = page.getByRole("table", { name: "Tools they can call" });
  const row = table.getByRole("row").filter({ has: page.getByText(tool, { exact: true }) });
  await expect(row).toBeVisible();
  await expect(row.getByText("Checking")).toHaveCount(0);
  return row.getByRole("cell").last().innerText();
}
