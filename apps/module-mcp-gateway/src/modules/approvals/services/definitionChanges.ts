import type { IMemberChange } from "../interfaces/IMemberChange.ts";
import { diffLines } from "./diffLines.ts";
import { linesOf } from "./linesOf.ts";

/**
 * The changes of a tool definition, member by member: those the gateway
 * names as changed (`changedFields`), descriptions first, then the
 * schemas and the rest. Without a previous definition (a new tool) every
 * member of the current one is added.
 * @param previous The pinned definition, or `null` for a new tool.
 * @param current The current definition.
 * @param changedFields The members the gateway names as changed.
 * @returns The changes, member by member.
 */
export function definitionChanges(
  previous: Readonly<Record<string, unknown>> | null,
  current: Readonly<Record<string, unknown>>,
  changedFields: readonly string[],
): IMemberChange[] {
  const order = ["description", "title", "inputSchema", "outputSchema", "annotations"];
  const rank = (member: string) => (order.includes(member) ? order.indexOf(member) : order.length);
  const members = previous === null ? Object.keys(current) : changedFields;
  return members
    .toSorted((left, right) => rank(left) - rank(right) || left.localeCompare(right))
    .map((member) => {
      const before = previous?.[member];
      const after = current[member];
      // Text only while both sides are text; otherwise JSON on both sides, so the types show.
      const shouldKeepText = [before, after].every(
        (value) => value === undefined || typeof value === "string",
      );
      return { member, lines: diffLines(linesOf(before, shouldKeepText), linesOf(after, shouldKeepText)) };
    });
}
