import { screen } from "@testing-library/react";

/**
 * The questions the overview shows, in page order.
 * @returns The questions, once the first is shown.
 */
export async function overviewQuestions(): Promise<string[]> {
  await screen.findAllByRole("heading", { level: 2 });
  return screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent ?? "");
}
