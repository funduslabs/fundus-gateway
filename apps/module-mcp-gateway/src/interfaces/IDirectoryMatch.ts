/** A match of the directory search. */
export interface IDirectoryMatch {
  /** The subject's id. */
  readonly id: string;
  /** Its name. */
  readonly label: string;
  /** Its email or description. */
  readonly description?: string | undefined;
}
