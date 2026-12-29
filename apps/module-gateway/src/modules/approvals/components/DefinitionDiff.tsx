import {
  Badge,
  Code,
  Heading,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IDiffLine } from "../interfaces/IDiffLine.ts";
import type { IDefinitionDiffProps } from "../interfaces/IDefinitionDiffProps.ts";
import type { IMemberChange } from "../interfaces/IMemberChange.ts";
import { visibleText } from "../services/visibleText.ts";

/** Texts of `pages.approvals.diff`. */
const DIFF = "pages.approvals.diff";

/**
 * The changes of a tool definition, one table per changed member: removed
 * lines and added ones are named in words, not only by colour, so a screen
 * reader and a colour-blind approver read the same diff. Spaces keep their
 * width and invisible characters are shown (`visibleText`).
 * @param props The changes of a tool definition.
 * @returns One section per changed member.
 */
export function DefinitionDiff({ changes }: IDefinitionDiffProps): ReactElement {
  const i18n = useI18n();
  const memberName = (member: string) =>
    ["description", "title", "inputSchema", "outputSchema", "annotations", "name"].includes(member)
      ? i18n.t(`${DIFF}.member.${member}`)
      : member;
  return (
    <>
      {changes.map((change) => (
        <MemberDiff key={change.member} change={change} name={memberName(change.member)} />
      ))}
    </>
  );
}

/** The table of one changed member. */
function MemberDiff({ change, name }: { readonly change: IMemberChange; readonly name: string }) {
  const i18n = useI18n();
  return (
    <section aria-label={name} className="flex flex-col gap-2">
      <Heading level={3} size="sm">
        {name} <Code>{change.member}</Code>
      </Heading>
      <Table>
        <TableCaption>{i18n.t(`${DIFF}.caption`, { member: name })}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.fixed(`${DIFF}.columnChange`)}</TableHead>
            <TableHead>{i18n.fixed(`${DIFF}.columnLine`)}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {change.lines.map((line, index) => (
            // Lines have no identity of their own; the diff is rendered whole.
            // oxlint-disable-next-line react/no-array-index-key
            <LineRow key={index} line={line} />
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

/** One line of the diff, its change named in words. */
function LineRow({ line }: { readonly line: IDiffLine }) {
  const i18n = useI18n();
  return (
    <TableRow>
      <TableCell>
        {line.kind === "same" ? (
          <span>{i18n.fixed(`${DIFF}.same`)}</span>
        ) : (
          <Badge tone={line.kind === "removed" ? "danger" : "success"}>
            {i18n.fixed(`${DIFF}.${line.kind}`)}
          </Badge>
        )}
      </TableCell>
      <TableCell>
        {/* Spaces are kept as they are: they belong to the definition. */}
        <Code style={{ whiteSpace: "pre-wrap" }}>
          {line.kind === "removed" ? "- " : line.kind === "added" ? "+ " : "  "}
          {visibleText(line.text)}
        </Code>
      </TableCell>
    </TableRow>
  );
}
