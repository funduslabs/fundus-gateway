/**
 * Gives the focus back to the list's link of the record, or, when the list
 * does not show it (a link from elsewhere, another page), to the heading.
 * @param recordId The record whose details the panel showed last.
 */
export function focusAfterPanel(recordId: string | undefined): void {
  const link =
    recordId === undefined ? null : document.querySelector<HTMLElement>(`a[data-record="${recordId}"]`);
  if (link !== null) {
    link.focus();
    return;
  }
  const heading = document.querySelector("h1");
  if (heading === null) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus();
}
