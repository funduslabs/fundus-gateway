/** The title of a list that could not be read, and how to read it again. */
export interface IAccessLoadFailedProps {
  /** Says what could not be read. */
  readonly title: string;
  /** Reads it again. */
  readonly onRetry: () => void;
}
