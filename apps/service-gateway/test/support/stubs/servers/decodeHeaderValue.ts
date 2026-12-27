/** The shape of an encoded value, `=?base64?…?=`. */
const SENTINEL = /^=\?base64\?(.*)\?=$/su;

/** A plain value: printable ASCII; anything else must have been encoded. */
const PLAIN = /^[\x20-\x7e]*$/u;

/** Base64 with padding only at the end. */
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u;

/**
 * The value of an `Mcp-Name` or `Mcp-Param-*` header as the sender meant
 * it: Base64 of UTF-8 when it is written as `=?base64?…?=`, as the
 * Streamable HTTP transport defines, else as it is. A sender encodes every
 * plain value of that shape, so one whose payload is not Base64 of UTF-8 is
 * malformed, and so is a plain value that is not printable ASCII:
 * `undefined`, which matches no body value. A leading U+FEFF is part of
 * the value. A copy of the service's `decodeHeaderValue`: it imports
 * nothing, so the stub servers run on plain Node, and the features never
 * import the service's code.
 */
export function decodeHeaderValue(value: string): string | undefined {
  const payload = SENTINEL.exec(value)?.[1];
  if (payload === undefined) return PLAIN.test(value) ? value : undefined;
  if (!BASE64.test(payload)) return undefined;
  const bytes = Buffer.from(payload, "base64");
  const decoded = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  // Bytes that are not UTF-8 decode to U+FFFD and encode back to other bytes.
  return Buffer.from(decoded, "utf8").equals(bytes) ? decoded : undefined;
}
