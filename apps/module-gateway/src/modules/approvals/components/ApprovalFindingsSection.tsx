import {
  Code,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalFindingsSectionProps } from "../interfaces/IApprovalFindingsSectionProps.ts";
import type { IFinding } from "../interfaces/IFinding.ts";
import { visibleCharacters } from "../services/visibleCharacters.ts";

/** Texts of `pages.approvals.findings`. */
const FINDINGS = "pages.approvals.findings";

/**
 * The passages of the definitions that may be hidden instructions, each with its tool, its place and why it is
 * suspicious. Without a finding nothing is shown: that the check found nothing says nothing about the definitions.
 * @param props The request whose suspicious passages are shown.
 * @returns The section, or nothing without a finding.
 */
export function ApprovalFindingsSection({ approval }: IApprovalFindingsSectionProps): ReactElement | null {
  const i18n = useI18n();
  const { findings, snapshot } = approval;
  if (findings === null || findings.length === 0) return null;
  const tools = "tool" in snapshot ? [snapshot.tool] : snapshot.tools;
  const names = new Map(tools.map((tool) => [tool.id, tool.exposedName]));
  return (
    <ConsoleSection
      title={i18n.fixed(`${FINDINGS}.title`)}
      description={i18n.fixed(`${FINDINGS}.description`)}
    >
      <Table>
        <TableCaption>{i18n.fixed(`${FINDINGS}.caption`)}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.fixed(`${FINDINGS}.columnPassage`)}</TableHead>
            <TableHead>{i18n.fixed(`${FINDINGS}.columnReason`)}</TableHead>
            <TableHead>{i18n.fixed(`${FINDINGS}.columnPlace`)}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {findings.map((finding) => (
            <FindingRow
              key={`${finding.toolId} ${finding.pointer} ${finding.reason}`}
              finding={finding}
              toolName={names.get(finding.toolId) ?? finding.toolId}
            />
          ))}
        </TableBody>
      </Table>
    </ConsoleSection>
  );
}

/** One finding: the passage marked in its text, why it is suspicious and where it stands. */
function FindingRow({ finding, toolName }: { readonly finding: IFinding; readonly toolName: string }) {
  const i18n = useI18n();
  return (
    <TableRow>
      <TableCell>
        <ProseCell>
          {/* Spaces are kept as they are: they belong to the definition. */}
          <Code style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {visibleCharacters(finding.before)}
            <mark>{visibleCharacters(finding.passage)}</mark>
            {visibleCharacters(finding.after)}
          </Code>
        </ProseCell>
      </TableCell>
      <TableCell>
        <ProseCell>{i18n.fixed(`${FINDINGS}.reason.${finding.reason}`)}</ProseCell>
      </TableCell>
      <TableCell>
        <ProseCell>
          <Code className="break-all">{toolName}</Code> <Code className="break-all">{finding.pointer}</Code>
        </ProseCell>
      </TableCell>
    </TableRow>
  );
}
