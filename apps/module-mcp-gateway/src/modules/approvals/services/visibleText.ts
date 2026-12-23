import { visibleCharacters } from "./visibleCharacters.ts";

/**
 * A line with what a reader would not see made visible, since a definition
 * that differs only there is a different definition: trailing spaces as `·`
 * and invisible characters as `visibleCharacters` shows them.
 * @param line The line.
 * @returns The line with its invisible characters shown.
 */
export function visibleText(line: string): string {
  const shown = visibleCharacters(line);
  const trailing = /[ ]+$/u.exec(shown)?.[0].length ?? 0;
  return trailing === 0 ? shown : shown.slice(0, -trailing) + "·".repeat(trailing);
}
