import { decodeJwtPart } from "./decodeJwtPart.ts";
import { encodeJwtPart } from "./encodeJwtPart.ts";

/**
 * A copy of a signed JWT with one claim of its payload changed and the
 * original signature kept, as a caller who edits a token would send it.
 */
export function withChangedClaim(jwt: string, claim: string, value: string): string {
  const [header = "", payload = "", signature = ""] = jwt.split(".");
  return [header, encodeJwtPart({ ...decodeJwtPart(payload), [claim]: value }), signature].join(".");
}
