/** One line of a diff: in both versions, only in the previous one, or only in the current one. */
export interface DiffLine {
  readonly kind: "same" | "removed" | "added";
  readonly text: string;
}

/** The lines of a definition member as people read them: text as it is, anything else as indented JSON. */
export function linesOf(value: unknown): string[] {
  if (value === undefined) return [];
  return (typeof value === "string" ? value : JSON.stringify(value, null, 2)).split("\n");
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
    .map((member) => ({
      member,
      lines: diffLines(linesOf(previous?.[member]), linesOf(current[member])),
    }));
}
