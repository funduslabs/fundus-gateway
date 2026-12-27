import { DEFINITION_FINDING_PATTERNS } from "../constants/DEFINITION_FINDING_PATTERNS.ts";
import { UNSEEN_CHARACTERS } from "../constants/UNSEEN_CHARACTERS.ts";
import type { IDefinitionFinding } from "../interfaces/IDefinitionFinding.ts";
import { comparableTextOf } from "./comparableTextOf.ts";

/** Most characters of a passage a finding keeps. */
const MAX_PASSAGE = 200;

/** Most characters of the text before and after a passage a finding keeps. */
const MAX_CONTEXT = 120;

/** Halves of a surrogate pair, which cutting a text can leave and PostgreSQL cannot store. */
const UNPAIRED_SURROGATES = /\p{Cs}/gu;

/** The part of a text between two indexes, without a character cut in half. */
function partOf(text: string, start: number, end: number): string {
  return text.slice(Math.max(0, start), end).replaceAll(UNPAIRED_SURROGATES, "");
}

/** A passage of a text with its reason and what stands around it. */
function findingOf(
  text: string,
  found: { readonly reason: IDefinitionFinding["reason"]; readonly start: number; readonly end: number },
): Omit<IDefinitionFinding, "toolId" | "pointer"> {
  const { reason, start } = found;
  const end = Math.min(found.end, start + MAX_PASSAGE);
  return {
    reason,
    before: partOf(text, start - MAX_CONTEXT, start),
    passage: partOf(text, start, end),
    after: partOf(text, end, end + MAX_CONTEXT),
  };
}

/**
 * The suspicious passages of one text of a tool definition: the first one for each reason.
 *
 * @param text - The text as the server listed it.
 * @returns The passages as they stand in the text, with their reasons; empty when no pattern matches, which does not
 *   mean that the text is harmless.
 */
export function textFindingsOf(text: string): Omit<IDefinitionFinding, "toolId" | "pointer">[] {
  const findings: Omit<IDefinitionFinding, "toolId" | "pointer">[] = [];
  const unseen = UNSEEN_CHARACTERS.exec(text);
  if (unseen !== null) {
    const { index: start } = unseen;
    findings.push(findingOf(text, { reason: "invisible_characters", start, end: start + unseen[0].length }));
  }
  const comparable = comparableTextOf(text);
  for (const { reason, pattern } of DEFINITION_FINDING_PATTERNS) {
    const match = findings.some((finding) => finding.reason === reason)
      ? null
      : pattern.exec(comparable.text);
    const start = match === null ? undefined : comparable.starts[match.index];
    const end = match === null ? undefined : comparable.ends[match.index + match[0].length - 1];
    if (start !== undefined && end !== undefined) findings.push(findingOf(text, { reason, start, end }));
  }
  return findings;
}
