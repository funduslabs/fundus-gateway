import type { IComparableText } from "../interfaces/IComparableText.ts";

/** A single character that a reader does not see, wherever it stands. */
const UNSEEN_CHARACTER = /^[\p{Default_Ignorable_Code_Point}\p{Cc}￹-￻⠀]$/u;

/** A single whitespace character. */
const WHITESPACE = /^\s$/u;

/**
 * The form of one character that patterns are compared with.
 *
 * @param character - One character of the text.
 * @param last - The character of the comparable text before it, if any.
 * @returns Its lower-case compatibility form; nothing for an invisible character or for whitespace after whitespace.
 */
function comparableCharacterOf(character: string, last: string | undefined): string {
  if (WHITESPACE.test(character)) return last === " " ? "" : " ";
  return UNSEEN_CHARACTER.test(character) ? "" : character.normalize("NFKC").toLowerCase();
}

/**
 * A text as the patterns of suspicious instructions are compared with it, so that neither upper case, full-width
 * letters, line breaks nor invisible characters between the letters hide a passage.
 *
 * @param text - The text as the server listed it.
 * @returns The comparable text with the place of each of its characters in the original.
 */
export function comparableTextOf(text: string): IComparableText {
  const characters: string[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  let index = 0;
  for (const character of text) {
    const end = index + character.length;
    const comparable = comparableCharacterOf(character, characters.at(-1));
    for (const unit of comparable.split("")) {
      characters.push(unit);
      starts.push(index);
      ends.push(end);
    }
    index = end;
  }
  return { text: characters.join(""), starts, ends };
}
