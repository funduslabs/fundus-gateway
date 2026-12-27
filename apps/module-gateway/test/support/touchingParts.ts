import type { Page } from "playwright/test";

/**
 * The parts of the open story that touch the one above them: a table, a
 * message, a field, a list of choices or a button without space before it.
 * Inside of a table, a field or a message the design system sets the space.
 * @param page The test's page, with a story open.
 * @returns The texts of each pair, for the failure's message.
 */
export async function touchingParts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const part =
      "[data-slot=table-container], [data-slot=alert], [data-slot=field], [data-slot=page-section], [data-slot=button], form, figure";
    const inside = "table, [data-slot^=field], [data-slot=alert], [data-slot=page-header], button, dl";
    const textOf = (element: Element) => element.textContent.trim().slice(0, 40);
    return [...document.querySelectorAll(`:is(#storybook-root, [role=dialog]) :is(${part})`)].flatMap(
      (below) => {
        let above = below.previousElementSibling;
        while (above !== null && above.getBoundingClientRect().height === 0)
          above = above.previousElementSibling;
        if (above === null || below.parentElement?.closest(inside)) return [];
        const space = below.getBoundingClientRect().top - above.getBoundingClientRect().bottom;
        // Beside each other, not below: the space is negative by a whole line.
        return space > -2 && space < 4 && below.getBoundingClientRect().height > 0
          ? [`"${textOf(above)}" and "${textOf(below)}"`]
          : [];
      },
    );
  });
}
