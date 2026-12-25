/** Gives the focus to the page's heading once the button or dialog that had it is gone. */
export function focusHeading(): void {
  const heading = [...document.querySelectorAll("h1")].find((candidate) => candidate.checkVisibility());
  if (heading === undefined) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus();
}
