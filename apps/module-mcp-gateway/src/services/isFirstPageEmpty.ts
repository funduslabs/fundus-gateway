/**
 * Whether a list read a page at a time is on its first page and that page holds nothing.
 * @param page The page as read, `undefined` while it is read.
 * @param after The cursor of the page, `undefined` for the first one.
 * @returns `true` when the first page has been read and is empty.
 */
export function isFirstPageEmpty(
  page: { readonly items: readonly unknown[] } | undefined,
  after: string | undefined,
): boolean {
  return page !== undefined && page.items.length === 0 && after === undefined;
}
