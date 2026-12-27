import { createHmac } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { installationError } from "./installationError.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";

/** The Base32 alphabet of RFC 4648. */
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Decodes Base32 without padding. */
function base32Decode(text: string): IResult<Buffer, IInstallationError> {
  let bits = "";
  for (const character of text.replace(/=+$/u, "").toUpperCase()) {
    const index = BASE32.indexOf(character);
    if (index < 0) return err(installationError("The authenticator secret is not Base32."));
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes = bits.match(/.{8}/gu) ?? [];
  return ok(Buffer.from(bytes.map((byte) => Number.parseInt(byte, 2))));
}

/**
 * The current code of an authenticator app enrolled with an `otpauth://`
 * URI (RFC 6238; SHA-1, the digits and period the URI states).
 *
 * @param uri - The `otpauth://` URI of the enrolment, with its secret.
 * @param now - The time in milliseconds since the epoch the code is for.
 * @returns The code, or why the URI or its secret is malformed.
 */
export function totpOf(uri: string, now = Date.now()): IResult<string, IInstallationError> {
  const parameters = URL.parse(uri)?.searchParams;
  if (parameters === undefined) return err(installationError("The authenticator URI is not a URL."));
  const secret = base32Decode(parameters.get("secret") ?? "");
  if (!secret.isOk) return secret;
  const digits = Number(parameters.get("digits") ?? "6");
  const period = Number(parameters.get("period") ?? "30");
  const algorithm = (parameters.get("algorithm") ?? "SHA1").toLowerCase();
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / period)));
  const hmac = createHmac(algorithm, secret.value).update(counter).digest();
  const offset = (hmac.at(-1) ?? 0) & 0x0f;
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return ok(String(value).padStart(digits, "0"));
}
