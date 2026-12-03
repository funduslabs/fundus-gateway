import { usePlatform } from "@funduslabs/module-sdk";
import { Alert, Button, PageSection, Spinner } from "@funduslabs/ui";
import type { ReactNode } from "react";

/** Texts of `pages.overview`. */
export const OVERVIEW = "pages.overview";

export interface QuestionCardProps {
  /** Key of the card's texts: `pages.overview.<key>.title` (the question) and `.description`. */
  readonly textKey: string;
  /** The query of the card's answer. */
  readonly answer: {
    readonly isPending: boolean;
    readonly isError: boolean;
    readonly refetch: () => unknown;
  };
  /** Links to the detail views and actions, right of the question. */
  readonly actions?: ReactNode;
  /** The answer, rendered once it is loaded. */
  readonly children?: ReactNode;
}

/** One question of the overview with its answer, or why the answer is missing. */
export function QuestionCard({ textKey, answer, actions, children }: QuestionCardProps) {
  const { i18n } = usePlatform();
  return (
    <PageSection
      title={i18n.t(`${OVERVIEW}.${textKey}.title`)}
      description={i18n.t(`${OVERVIEW}.${textKey}.description`)}
      actions={actions}
    >
      {answer.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${OVERVIEW}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void answer.refetch()}>
              {i18n.t(`${OVERVIEW}.retry`)}
            </Button>
          }
        >
          {i18n.t(`${OVERVIEW}.loadFailedDescription`)}
        </Alert>
      ) : answer.isPending ? (
        <Spinner label={i18n.t(`${OVERVIEW}.loading`)} />
      ) : (
        children
      )}
    </PageSection>
  );
}
