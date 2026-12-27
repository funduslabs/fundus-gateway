import { DescriptionList } from "@fundusstack/module-sdk/components";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IReidentificationDecisionSectionProps } from "../interfaces/IReidentificationDecisionSectionProps.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * The second person's decision with their comment.
 * @param props The re-identification request whose decision is shown.
 * @returns The section, or nothing before the decision.
 */
export function ReidentificationDecisionSection({
  request,
}: IReidentificationDecisionSectionProps): ReactElement | null {
  const i18n = useI18n();
  const decision = request.decision;
  if (decision === null) return null;
  return (
    <ConsoleSection title={i18n.t(`${DETAIL}.decisionTitle`)}>
      <DescriptionList
        items={[
          {
            key: "outcome",
            term: i18n.t(`${DETAIL}.outcome`),
            details: i18n.t(`${DETAIL}.decided.${decision.outcome}`),
          },
          {
            key: "approver",
            term: i18n.t(`${DETAIL}.approver`),
            details: <PrincipalName principal={decision.approver} />,
          },
          ...(decision.comment === null
            ? []
            : [{ key: "comment", term: i18n.t(`${DETAIL}.comment`), details: decision.comment }]),
          {
            key: "decidedAt",
            term: i18n.t(`${DETAIL}.decidedAt`),
            details: i18n.formatDate(decision.decidedAt, { dateStyle: "medium", timeStyle: "short" }),
          },
        ]}
      />
    </ConsoleSection>
  );
}
