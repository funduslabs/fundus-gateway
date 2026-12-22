/** The longest MCP URL the gateway stores. */
const MAX_LENGTH = 2048;

/**
 * Whether an entered text can be the MCP URL of a server; the gateway checks the rest.
 * @param url The text, as entered.
 * @returns Whether it is a full URL that is not too long.
 */
export function isMcpUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.length <= MAX_LENGTH && URL.canParse(trimmed);
}
