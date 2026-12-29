import { Code, DescriptionList, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalToolChangeSectionProps } from "../interfaces/IApprovalToolChangeSectionProps.ts";
import { definitionChanges } from "../services/definitionChanges.ts";
import { DefinitionDiff } from "./DefinitionDiff.tsx";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * A tool's request: the readable diff of its definition against the pinned one.
 * @param props The tool's request whose change is shown.
 * @returns The section.
 */
export function ApprovalToolChangeSection({ snapshot }: IApprovalToolChangeSectionProps): ReactElement {
  const i18n = useI18n();
  const changes = definitionChanges(
    snapshot.previous?.definition ?? null,
    snapshot.current.definition,
    snapshot.changedFields,
  );
  return (
    <ConsoleSection
      title={i18n.fixed(`${DETAIL}.diffTitle.${snapshot.change}`)}
      description={i18n.t(`${DETAIL}.diffDescription.${snapshot.change}`, {
        tool: snapshot.tool.exposedName,
      })}
    >
      {snapshot.change === "changed" && snapshot.changedFields.length === 0 ? (
        <Text tone="muted">{i18n.fixed(`${DETAIL}.noChangedFields`)}</Text>
      ) : (
        <DefinitionDiff changes={changes} />
      )}
      <DescriptionList
        items={[
          ...(snapshot.previous === null
            ? []
            : [
                {
                  key: "previous",
                  term: i18n.fixed(`${DETAIL}.previousHash`),
                  details: <Code>{snapshot.previous.definitionHash.slice(0, 12)}</Code>,
                },
              ]),
          {
            key: "current",
            term: i18n.fixed(`${DETAIL}.currentHash`),
            details: <Code>{snapshot.current.definitionHash.slice(0, 12)}</Code>,
          },
        ]}
      />
    </ConsoleSection>
  );
}
