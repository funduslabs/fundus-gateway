import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, Text } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditRecordExplanationProps } from "../interfaces/IAuditRecordExplanationProps.ts";
import type { INextStepLink } from "../interfaces/INextStepLink.ts";
import { nextStepLinks } from "../services/nextStepLinks.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.audit.detail`. */
const DETAIL = "pages.audit.detail";

/** The tone of the explanation per decision. */
const EXPLANATION_TONE = { allowed: "success", observed: "warning", denied: "danger" } as const;

/**
 * "Why was this blocked?": the rule that applied, in words, and what to do about it.
 * @param props The record whose decision is explained.
 * @returns The explanation and the next step.
 */
export function AuditRecordExplanation({ record }: IAuditRecordExplanationProps): ReactElement {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const rule = record.explanation.rule;
  const links = nextStepLinks(record).filter((link) =>
    link.permissions.some((permission) => granted.has(permission)),
  );
  return (
    <>
      <Alert tone={EXPLANATION_TONE[record.decision]} title={i18n.t(`pages.audit.rule.${rule}.title`)}>
        {i18n.t(`pages.audit.rule.${rule}.summary`)}
      </Alert>
      {record.explanation.nextStep === null ? null : (
        <ConsoleSection title={i18n.t(`${DETAIL}.nextStep`)}>
          <Text>{i18n.t(`pages.audit.rule.${rule}.nextStep`)}</Text>
          {links.length === 0 ? null : <NextStepButtons links={links} />}
        </ConsoleSection>
      )}
    </>
  );
}

/** The links of the next step the session may open. */
function NextStepButtons({ links }: { readonly links: readonly INextStepLink[] }) {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <div>
      {links.map(({ area, segments, key }, index) => (
        <span key={key}>
          {index === 0 ? null : " "}
          <Button asChild variant="secondary">
            <RouterLink to={path(area, ...segments)}>{i18n.t(`${DETAIL}.${key}`)}</RouterLink>
          </Button>
        </span>
      ))}
    </div>
  );
}
