/** A value Base64-encoded as `=?base64?…?=`, with padding only at the end. */
const ENCODED = /^=\?base64\?((?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?)\?=$/u;

/**
 * The value of an `Mcp-Name` or `Mcp-Param-*` header as the sender meant
 * it: Base64 of UTF-8 when it is written as `=?base64?…?=`, as the
 * Streamable HTTP transport defines, else as it is. `undefined` for an
 * encoded value whose bytes are not UTF-8, which matches no body value.
 */
export function decodeHeaderValue(value: string): string | undefined {
  if (!value.startsWith("=?")) return value;
  const encoded = ENCODED.exec(value)?.[1];
  if (encoded === undefined) return value;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(encoded, "base64"));
  } catch {
    return undefined;
  }
}
