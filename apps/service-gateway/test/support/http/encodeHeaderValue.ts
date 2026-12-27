/** Printable ASCII without leading or trailing white space: sent as it is. */
const PLAIN = /^(?:[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?)?$/u;

/**
 * A value for an `Mcp-Name` header as a client of MCP 2026-07-28 sends it: as it is when it is printable ASCII, else
 * Base64 of its UTF-8 bytes as `=?base64?…?=`. The features' own, not the service's, whose code they never import.
 */
export function encodeHeaderValue(value: string): string {
  if (PLAIN.test(value) && !value.startsWith("=?")) return value;
  return `=?base64?${Buffer.from(value, "utf8").toString("base64")}?=`;
}
