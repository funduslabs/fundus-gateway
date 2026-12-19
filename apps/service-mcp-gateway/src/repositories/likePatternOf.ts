/**
 * The `ILIKE` pattern of a search for `text` anywhere: `%` and `_` match literally, and so does the escape character.
 *
 * @param text - The search text as the caller gave it.
 * @returns The pattern: the escaped text between two `%`.
 */
export function likePatternOf(text: string): string {
  return `%${text.replaceAll(/[\\%_]/gu, (character) => `\\${character}`)}%`;
}
