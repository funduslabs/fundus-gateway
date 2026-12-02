/** One line of a diff: in both versions, only in the previous one, or only in the current one. */
export interface DiffLine {
  readonly kind: "same" | "removed" | "added";
  readonly text: string;
}

/**
 * The lines of a definition member as people read them: text as it is when
 * `asText`, anything else as indented JSON, so a type change (`"true"` to
 * `true`) shows.
 */
export function linesOf(value: unknown, asText = typeof value === "string"): string[] {
  if (value === undefined) return [];
  return (asText && typeof value === "string" ? value : JSON.stringify(value, null, 2)).split("\n");
}

/** Characters a reader would not see: controls, format characters and unusual spaces. */
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/gu;

/**
 * A line with what a reader would not see made visible, since a definition
 * that differs only there is a different definition (ADR 0013): a tab as
 * `→`, trailing spaces as `·`, any other invisible character as `\u{…}`.
 */
export function visibleText(line: string): string {
  const shown = line.replaceAll(INVISIBLE, (character) =>
    character === "\t" ? "→" : `\\u{${character.codePointAt(0)!.toString(16).padStart(4, "0")}}`,
  );
  const trailing = /[ ]+$/u.exec(shown)?.[0].length ?? 0;
  return trailing === 0 ? shown : shown.slice(0, -trailing) + "·".repeat(trailing);
}

/**
 * The line diff of two texts by their longest common subsequence: the
 * lines both keep, in order, with the removed ones before the added ones
 * wherever they differ. Definitions are short, so the quadratic table is
 * fine; beyond `limit` lines the diff is every previous line removed and
 * every current line added.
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

/** One changed member of a tool definition with the diff of its lines. */
export interface MemberChange {
  readonly member: string;
  readonly lines: readonly DiffLine[];
}

/**
 * The changes of a tool definition, member by member: those the gateway
 * names as changed (`changedFields`), descriptions first, then the
 * schemas and the rest. Without a previous definition (a new tool) every
 * member of the current one is added.
 */
export function definitionChanges(
  previous: Readonly<Record<string, unknown>> | null,
  current: Readonly<Record<string, unknown>>,
  changedFields: readonly string[],
): MemberChange[] {
  const order = ["description", "title", "inputSchema", "outputSchema", "annotations"];
  const rank = (member: string) => (order.includes(member) ? order.indexOf(member) : order.length);
  const members = previous === null ? Object.keys(current) : changedFields;
  return members
    .toSorted((left, right) => rank(left) - rank(right) || left.localeCompare(right))
    .map((member) => {
      const before = previous?.[member];
      const after = current[member];
      // Text only while both sides are text; otherwise JSON on both sides, so the types show.
      const asText = [before, after].every((value) => value === undefined || typeof value === "string");
      return { member, lines: diffLines(linesOf(before, asText), linesOf(after, asText)) };
    });
}
