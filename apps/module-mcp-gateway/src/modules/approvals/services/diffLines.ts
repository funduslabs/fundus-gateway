import type { DiffLine } from "../interfaces/DiffLine.ts";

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
export function diffLines(previous: readonly string[], current: readonly string[], limit = 2000): DiffLine[] {
  if (previous.length > limit || current.length > limit) {
    return [
      ...previous.map((text) => ({ kind: "removed" as const, text })),
      ...current.map((text) => ({ kind: "added" as const, text })),
    ];
  }
  // common[i][j]: the length of the longest common subsequence of previous[i..] and current[j..].
  const common = Array.from({ length: previous.length + 1 }, () =>
    Array.from({ length: current.length + 1 }, () => 0),
  );
  for (let i = previous.length - 1; i >= 0; i -= 1) {
    for (let j = current.length - 1; j >= 0; j -= 1) {
      common[i]![j] =
        previous[i] === current[j]
          ? common[i + 1]![j + 1]! + 1
          : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
    }
  }
  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < previous.length && j < current.length) {
    if (previous[i] === current[j]) {
      lines.push({ kind: "same", text: previous[i]! });
      i += 1;
      j += 1;
    } else if (common[i + 1]![j]! >= common[i]![j + 1]!) {
      lines.push({ kind: "removed", text: previous[i]! });
      i += 1;
    } else {
      lines.push({ kind: "added", text: current[j]! });
      j += 1;
    }
  }
  for (; i < previous.length; i += 1) lines.push({ kind: "removed", text: previous[i]! });
  for (; j < current.length; j += 1) lines.push({ kind: "added", text: current[j]! });
  return lines;
}
