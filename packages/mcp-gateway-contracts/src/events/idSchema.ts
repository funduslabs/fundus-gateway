import { z } from "zod";

/**
 * zod schema of an id with `prefix`: the prefix, `_` and 26 characters of
 * lowercase Crockford base32. The ids of the platform's resources that
 * `createId` of `@funduslabs/core` makes (`ten`, `usr`, `sac`, `tea`) have
 * this form; so do pseudonyms (`psn`), which `@funduslabs/pseudonymization`
 * makes from random bits only.
 */
export function idSchema(prefix: string) {
  return z.string().regex(new RegExp(`^${prefix}_[0-9a-hjkmnp-tv-z]{26}$`, "u"), `must be a ${prefix}_ id.`);
}
