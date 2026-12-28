/**
 * The scopes in a text that separates them by spaces.
 * @param text The scopes as entered.
 * @returns The scopes, in order; empty for a blank text.
 */
export function scopesOf(text: string): string[] {
  return text.split(/\s+/u).filter((scope) => scope !== "");
}
