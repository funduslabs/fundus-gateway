import type { IDirectoryMatch } from "./IDirectoryMatch.ts";
import type { ISubjectChoiceProps } from "./ISubjectChoiceProps.ts";

/** What a search of one kind found, the chosen subject, and what to call when it changes. */
export interface IMatchListProps extends ISubjectChoiceProps {
  /** What a search of one kind found: the matches of its first page, or where the search stands. */
  readonly found: {
    /** Whether the search failed. */
    readonly isError: boolean;
    /** The matches, `undefined` while the search runs. */
    readonly matches: readonly IDirectoryMatch[] | undefined;
  };
}
