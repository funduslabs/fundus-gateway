import { Alert, Button, Spinner } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import type { IQuestionCardProps } from "../interfaces/IQuestionCardProps.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/**
 * One question of the overview with its answer, or why the answer is missing.
 * @param props The question's texts, the query of its answer, its actions and the answer.
 * @returns The card.
 */
export function QuestionCard({ textKey, answer, actions, children }: IQuestionCardProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsoleSection
      title={i18n.fixed(`${OVERVIEW}.${textKey}.title`)}
      description={i18n.fixed(`${OVERVIEW}.${textKey}.description`)}
      actions={actions}
    >
      {answer.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.fixed(`${OVERVIEW}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void answer.refetch()}>
              {i18n.fixed(`${OVERVIEW}.retry`)}
            </Button>
          }
        >
          {i18n.fixed(`${OVERVIEW}.loadFailedDescription`)}
        </Alert>
      ) : answer.isPending ? (
        <Spinner label={i18n.t(`${OVERVIEW}.loading`)} />
      ) : (
        children
      )}
    </ConsoleSection>
  );
}
