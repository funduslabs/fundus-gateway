/** The `ILIKE` pattern of a search for `text` anywhere: `%` and `_` match literally, and so does the escape character. */
export function likePatternOf(text: string): string {
  return `%${text.replaceAll(/[\\%_]/gu, (character) => `\\${character}`)}%`;
}
