/**
 * Whether a list read a page at a time has a page before or after the current one.
 * @param cursors The cursors of the pages read so far; `undefined` for the first page.
 * @param next The cursor of the next page, `undefined` on the last one.
 * @returns `true` when there is more than one page to move between.
 */
export function hasSeveralPages(cursors: readonly (string | undefined)[], next: string | undefined): boolean {
  return cursors.length > 1 || next !== undefined;
}
