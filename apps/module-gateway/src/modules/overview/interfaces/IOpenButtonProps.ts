import type { ReactNode } from "react";

/** The detail view a button opens, and its text. */
export interface IOpenButtonProps {
  /** The path of the detail view. */
  readonly to: string;
  /** The search parameters of the detail view. */
  readonly search?: Record<string, string>;
  /** The text of the button. */
  readonly children: ReactNode;
}
