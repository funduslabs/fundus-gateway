import { fireEvent, screen, within } from "@testing-library/react";
import { expect } from "vitest";

/**
 * Stops the person of the page in a test with `reason` and waits until the stop shows.
 * @param reason Why the person is stopped.
 */
export async function stopPerson(reason: string) {
  fireEvent.click(await screen.findByRole("button", { name: "Stop this person" }));
  const dialog = await screen.findByRole("dialog", { name: "Stop this person?" });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: reason } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));
  expect(await screen.findByRole("button", { name: "Lift the stop" })).toBeDefined();
}
