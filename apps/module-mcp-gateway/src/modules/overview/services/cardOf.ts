import { screen } from "@testing-library/react";

/**
 * The section of the question `name`.
 * @param name The question.
 * @returns The section, once it is shown.
 */
export async function cardOf(name: string): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { level: 2, name });
  return heading.closest("section")!;
}
