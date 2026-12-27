/**
 * Runs of characters a reader does not see but a model reads: controls other than tab and line break, characters
 * Unicode ignores in display (zero-width and direction marks, tag characters, fillers) and the blank Braille cell.
 * Left out is what ordinary text needs: one variation selector, as in emoji, and a joiner within emoji or within a
 * word of a script that uses joiners.
 */
export const UNSEEN_CHARACTERS =
  /(?:(?!‌|‍|[︀-️])\p{Default_Ignorable_Code_Point}|(?![\t\n\r])\p{Cc}|[￹-￻]|⠀|(?<!\p{Extended_Pictographic}|\p{Emoji_Modifier}|️|\p{Script=Arabic}|\p{M})‍|(?<!\p{Script=Arabic}|\p{M})‌|[︀-️]{2,16})+/u;
