import type { ReactNode } from "react";

/** One question of the overview, the query of its answer and what it shows. */
export interface IQuestionCardProps {
  /** Key of the card's texts: `pages.overview.<key>.title` (the question) and `.description`. */
  readonly textKey: string;
  /** The query of the card's answer. */
  readonly answer: {
    /** Whether the answer is still loading. */
    readonly isPending: boolean;
    /** Whether the answer could not be loaded. */
    readonly isError: boolean;
    /** Loads the answer again. */
    readonly refetch: () => unknown;
  };
  /** Links to the detail views and actions, right of the question. */
  readonly actions?: ReactNode;
  /** The answer, rendered once it is loaded. */
  readonly children?: ReactNode;
}
