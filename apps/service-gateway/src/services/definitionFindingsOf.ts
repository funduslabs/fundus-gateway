import type { IDefinitionFinding } from "../interfaces/IDefinitionFinding.ts";
import { definitionTextsOf } from "./definitionTextsOf.ts";
import { textFindingsOf } from "./textFindingsOf.ts";

/** Most findings kept per tool; one is enough to require a reason, and a hostile definition could hold thousands. */
const MAX_FINDINGS = 20;

/**
 * The suspicious passages of a tool definition: in its name, title and description, and in every text and member
 * name of its schemas and other members.
 *
 * @param tool - The tool's ID and its definition as the server listed it.
 * @returns At most 20 findings, in the order of the definition.
 */
export function definitionFindingsOf(tool: {
  readonly id: string;
  readonly definition: Readonly<Record<string, unknown>>;
}): IDefinitionFinding[] {
  const findings: IDefinitionFinding[] = [];
  for (const { pointer, text } of definitionTextsOf(tool.definition)) {
    if (findings.length >= MAX_FINDINGS) break;
    findings.push(...textFindingsOf(text).map((finding) => ({ toolId: tool.id, pointer, ...finding })));
  }
  return findings.slice(0, MAX_FINDINGS);
}
