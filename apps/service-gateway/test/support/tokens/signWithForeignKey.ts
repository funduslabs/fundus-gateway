import { generateKeyPairSync, sign } from "node:crypto";
import { decodeJwtPart } from "./decodeJwtPart.ts";
import { encodeJwtPart } from "./encodeJwtPart.ts";

/**
 * A copy of a signed JWT with the same header (`kid` included) and claims,
 * signed RS256 with a new key the platform never published, as someone
 * forging a product JWT would send it.
 */
export function signWithForeignKey(jwt: string): string {
  const [header = "", payload = ""] = jwt.split(".");
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const signingInput = `${encodeJwtPart(decodeJwtPart(header))}.${payload}`;
  const signature = sign("RSA-SHA256", Buffer.from(signingInput), privateKey).toString("base64url");
  return `${signingInput}.${signature}`;
}
