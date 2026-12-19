import type { Locator } from "playwright/test";

/**
 * Searches the directory in a subject picker and chooses the match `name`.
 * @param container The subject picker, or an element around it.
 * @param kind The kind to choose first, as its radio is named.
 * @param search What to search for.
 * @param name The start of the match's name.
 */
export async function pickSubject(container: Locator, kind: string, search: string, name: string) {
  await container.getByRole("radio", { name: kind, exact: true }).click();
  await container.getByRole("searchbox").fill(search);
  await container.getByRole("radio", { name: new RegExp(`^${name}`, "u") }).click();
}
