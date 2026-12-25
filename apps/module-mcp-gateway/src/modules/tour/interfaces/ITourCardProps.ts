import type { ReactNode } from "react";

/** Props of `TourCard`. */
export interface ITourCardProps {
  /** The heading. */
  readonly title: string;
  /** A line above the text, such as the progress. */
  readonly description?: string | undefined;
  /** A button next to the heading. */
  readonly actions?: ReactNode;
  /** The buttons below the text. */
  readonly footer: ReactNode;
  /** Whether the heading takes the focus when it appears or changes. */
  readonly shouldFocus: boolean;
  /** The content. */
  readonly children: ReactNode;
}
