import type { ReactNode } from "react";

/** The title of a list that could not be read, and how to read it again. */
export interface IAccessLoadFailedProps {
  /** Says what could not be read. */
  readonly title: ReactNode;
  /** Reads it again. */
  readonly onRetry: () => void;
}
