/** Encodes the header or payload of a compact JWT (base64url JSON). */
export function encodeJwtPart(value: Readonly<Record<string, unknown>>): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}
