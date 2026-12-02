import { z } from "zod";

/**
 * zod schema of an id made by `createId` of `@funduslabs/core` with
 * `prefix`: the prefix, `_` and 26 characters of lowercase Crockford
 * base32. Ids of the platform (`ten`, `usr`, `sac`, `tea`), of
 * `@funduslabs/pseudonymization` (`psn`) and of the gateway share it.
 */
export function idSchema(prefix: string) {
  return z.string().regex(new RegExp(`^${prefix}_[0-9a-hjkmnp-tv-z]{26}$`, "u"), `must be a ${prefix}_ id.`);
}
