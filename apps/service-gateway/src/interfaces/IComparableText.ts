/** A text in the form patterns are compared with, and where each of its characters comes from. */
export interface IComparableText {
  /** The text in lower case, with compatibility letters unified and without invisible characters. */
  readonly text: string;
  /** Per UTF-16 unit of `text`, the index in the original text where the character it comes from starts. */
  readonly starts: readonly number[];
  /** Per UTF-16 unit of `text`, the index in the original text after the character it comes from. */
  readonly ends: readonly number[];
}
