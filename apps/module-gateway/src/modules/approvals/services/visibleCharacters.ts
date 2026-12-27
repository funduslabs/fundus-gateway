/** Characters a reader would not see: controls, format and ignorable characters, blanks and unusual spaces. */
const INVISIBLE = /(?!\n)[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\p{Zl}\p{Zp}   -   ⠀　]/gu;

/**
 * A text with the characters a reader would not see made visible: a tab as
 * `→`, any other as `\u{…}`. Spaces and line breaks stay as they are.
 * @param text The text.
 * @returns The text with its invisible characters shown.
 */
export function visibleCharacters(text: string): string {
  return text.replaceAll(INVISIBLE, (character) => {
    if (character === "\t") return "→";
    const code = character.codePointAt(0);
    return code === undefined ? character : `\\u{${code.toString(16).padStart(4, "0")}}`;
  });
}
