import type { Page } from "playwright/test";

/** What a row of a table may take of a phone's screen, in pixels. */
const MAX_ROW_HEIGHT = 200;

/**
 * What is hard to read in the open story on a phone: a row of a table that
 * other columns press together until it is very high, and an identifier or a
 * URL that runs beyond the window. The breadcrumb cuts a long name itself.
 * @param page The test's page, with a story open, as wide as a phone.
 * @returns The text of each, for the failure's message.
 */
export async function phoneProblems(page: Page): Promise<string[]> {
  return page.evaluate((maxRowHeight) => {
    const textOf = (element: Element) => element.textContent.trim().slice(0, 60);
    const rows = [...document.querySelectorAll("#storybook-root tbody tr")].filter(
      (row) => row.querySelectorAll("td").length > 1 && row.getBoundingClientRect().height > maxRowHeight,
    );
    const codes = [...document.querySelectorAll("#storybook-root code, [role=dialog] code")].filter(
      (code) =>
        code.closest("pre, nav, [data-slot=table-container]") === null &&
        code.getBoundingClientRect().right > window.innerWidth + 1,
    );
    return [
      ...rows.map((row) => `row of ${Math.round(row.getBoundingClientRect().height)} px: ${textOf(row)}`),
      ...codes.map((code) => `beyond the window: ${textOf(code)}`),
    ];
  }, MAX_ROW_HEIGHT);
}
