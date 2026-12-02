import { createHmac } from "node:crypto";

/** The Base32 alphabet of RFC 4648. */
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Decodes Base32 without padding. */
function base32Decode(text: string): Buffer {
  let bits = "";
  for (const character of text.replace(/=+$/u, "").toUpperCase()) {
    const index = BASE32.indexOf(character);
    if (index < 0) throw new Error("The authenticator secret is not Base32.");
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes = bits.match(/.{8}/gu) ?? [];
  return Buffer.from(bytes.map((byte) => Number.parseInt(byte, 2)));
}

/**
 * The current code of an authenticator app enrolled with an `otpauth://`
 * URI (RFC 6238; SHA-1, the digits and period the URI states).
 */
export function totpOf(uri: string, now = Date.now()): string {
  const parameters = new URL(uri).searchParams;
  const secret = base32Decode(parameters.get("secret") ?? "");
  const digits = Number(parameters.get("digits") ?? "6");
  const period = Number(parameters.get("period") ?? "30");
  const algorithm = (parameters.get("algorithm") ?? "SHA1").toLowerCase();
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / period)));
  const hmac = createHmac(algorithm, secret).update(counter).digest();
  const offset = (hmac.at(-1) ?? 0) & 0x0f;
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(value).padStart(digits, "0");
}
