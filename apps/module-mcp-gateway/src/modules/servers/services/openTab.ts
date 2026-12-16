import { fireEvent, screen } from "@testing-library/react";

/**
 * Opens a tab of the server page.
 * @param name The name of the tab.
 */
export function openTab(name: string) {
  const tab = screen.getByRole("tab", { name });
  fireEvent.mouseDown(tab);
  fireEvent.focus(tab);
}
