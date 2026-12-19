import type { IDiffLine } from "../interfaces/IDiffLine.ts";

/** A line only in the previous text. */
const removed = (text: string): IDiffLine => ({ kind: "removed", text });

/** A line only in the current text. */
const added = (text: string): IDiffLine => ({ kind: "added", text });

/**
 * The lengths of the longest common subsequences of the suffixes of two texts.
 * @param previous The lines of the previous text.
 * @param current The lines of the current text.
 * @returns The length for `previous[i..]` and `current[j..]`; 0 once either suffix is empty.
 */
function commonLengths(
  previous: readonly string[],
  current: readonly string[],
): (i: number, j: number) => number {
  const common = previous.map(() => current.map(() => 0));
  const length = (i: number, j: number): number => common[i]?.[j] ?? 0;
  for (const [i, row] of [...common.entries()].toReversed()) {
    for (const [j, line] of [...current.entries()].toReversed()) {
      row[j] = previous[i] === line ? length(i + 1, j + 1) + 1 : Math.max(length(i + 1, j), length(i, j + 1));
    }
  }
  return length;
}

/**
 * The line diff of two texts by their longest common subsequence: the
 * lines both keep, in order, with the removed ones before the added ones
 * wherever they differ. Definitions are short, so the quadratic table is
 * fine; beyond `limit` lines the diff is every previous line removed and
 * every current line added.
 * @param previous The lines of the previous text.
 * @param current The lines of the current text.
 * @param limit The most lines a side may have to be diffed line by line.
 * @returns The lines of the diff.
 */
export function diffLines(
  previous: readonly string[],
  current: readonly string[],
  limit = 2000,
): IDiffLine[] {
  if (previous.length > limit || current.length > limit)
    return [...previous.map(removed), ...current.map(added)];
  const common = commonLengths(previous, current);
  const lines: IDiffLine[] = [];
  let i = 0;
  let j = 0;
  let before = previous[i];
  let after = current[j];
  while (before !== undefined && after !== undefined) {
    if (before === after) {
      lines.push({ kind: "same", text: before });
      i += 1;
      j += 1;
    } else if (common(i + 1, j) >= common(i, j + 1)) {
      lines.push(removed(before));
      i += 1;
    } else {
      lines.push(added(after));
      j += 1;
    }
    before = previous[i];
    after = current[j];
  }
  return [...lines, ...previous.slice(i).map(removed), ...current.slice(j).map(added)];
}
