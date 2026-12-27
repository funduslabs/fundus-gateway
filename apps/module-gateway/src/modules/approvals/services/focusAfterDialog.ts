/**
 * Gives the focus back after the decision dialog closed: to the button that
 * opened it, or, once a decision removed the buttons, to the page's heading.
 * @param opener The button that opened the dialog.
 */
export function focusAfterDialog(opener: HTMLButtonElement | null): void {
  if (opener?.isConnected === true) {
    opener.focus();
    return;
  }
  const heading = document.querySelector("h1");
  if (heading === null) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus();
}
