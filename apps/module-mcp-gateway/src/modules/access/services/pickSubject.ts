import { fireEvent, within } from "@testing-library/react";

/**
 * Searches the directory in a subject picker of a test and chooses the match `name`.
 * @param container The subject picker, or an element around it.
 * @param kind The kind to choose first, as its radio is named.
 * @param search What to search for.
 * @param name The start of the match's name.
 */
export async function pickSubject(container: HTMLElement, kind: string, search: string, name: string) {
  fireEvent.click(within(container).getByRole("radio", { name: kind }));
  fireEvent.change(within(container).getByRole("searchbox"), { target: { value: search } });
  fireEvent.click(await within(container).findByRole("radio", { name: new RegExp(`^${name}`, "u") }));
}
