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
} from "@fundusstack/ui";
import { type MemberChange, visibleText } from "../services/definitionDiff.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.approvals.diff`. */
const DIFF = "pages.approvals.diff";

/**
 * The changes of a tool definition, one table per changed member: removed
 * lines and added ones are named in words, not only by colour, so a screen
 * reader and a colour-blind approver read the same diff. Spaces keep their
 * width and invisible characters are shown (`visibleText`).
 */
export function DefinitionDiff({ changes }: { readonly changes: readonly MemberChange[] }) {
  const i18n = useI18n();
  const memberName = (member: string) =>
    ["description", "title", "inputSchema", "outputSchema", "annotations", "name"].includes(member)
      ? i18n.t(`${DIFF}.member.${member}`)
      : member;
  return (
    <>
      {changes.map((change) => (
        <section key={change.member} aria-label={memberName(change.member)}>
          <Heading level={3} size="sm">
            {memberName(change.member)} <Code>{change.member}</Code>
          </Heading>
          <Table>
            <TableCaption>{i18n.t(`${DIFF}.caption`, { member: memberName(change.member) })}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{i18n.t(`${DIFF}.columnChange`)}</TableHead>
                <TableHead>{i18n.t(`${DIFF}.columnLine`)}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {change.lines.map((line, index) => (
                // Lines have no identity of their own; the diff is rendered whole.
                // oxlint-disable-next-line react/no-array-index-key
                <TableRow key={index}>
                  <TableCell>
                    {line.kind === "same" ? (
                      <span>{i18n.t(`${DIFF}.same`)}</span>
                    ) : (
                      <Badge tone={line.kind === "removed" ? "danger" : "success"}>
                        {i18n.t(`${DIFF}.${line.kind}`)}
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
              ))}
            </TableBody>
          </Table>
        </section>
      ))}
    </>
  );
}
