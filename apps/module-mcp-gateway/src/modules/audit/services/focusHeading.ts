/** Gives the focus to the page's heading once the buttons a dialog came from are gone. */
export function focusHeading(): void {
  const heading = document.querySelector("h1");
  if (heading === null) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus();
}
