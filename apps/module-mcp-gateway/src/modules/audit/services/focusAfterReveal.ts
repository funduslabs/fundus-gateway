/**
 * After the reveal dialog: the focus goes to the reveal button, or, once
 * the identity is shown, to its heading.
 */
export function focusAfterReveal(): void {
  const target =
    document.querySelector<HTMLElement>("[data-identity] h2") ??
    document.querySelector<HTMLElement>("[data-reveal]");
  if (target === null) return;
  if (target.tagName === "H2") target.setAttribute("tabindex", "-1");
  target.focus();
}
