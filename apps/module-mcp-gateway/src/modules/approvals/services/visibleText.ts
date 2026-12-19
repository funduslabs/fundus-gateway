/** Characters a reader would not see: controls, format characters and unusual spaces. */
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}   -   　]/gu;

/**
 * A line with what a reader would not see made visible, since a definition
 * that differs only there is a different definition: a tab as
 * `→`, trailing spaces as `·`, any other invisible character as `\u{…}`.
 * @param line The line.
 * @returns The line with its invisible characters shown.
 */
export function visibleText(line: string): string {
  const shown = line.replaceAll(INVISIBLE, (character) => {
    if (character === "\t") return "→";
    const code = character.codePointAt(0);
    return code === undefined ? character : `\\u{${code.toString(16).padStart(4, "0")}}`;
  });
  const trailing = /[ ]+$/u.exec(shown)?.[0].length ?? 0;
  return trailing === 0 ? shown : shown.slice(0, -trailing) + "·".repeat(trailing);
}
