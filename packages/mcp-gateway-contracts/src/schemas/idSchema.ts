import { z } from "zod";

/**
 * zod schema of an id with `prefix`: the prefix, `_` and 26 characters of
 * lowercase Crockford base32, the form of pseudonyms (`psn`), which
 * `@fundusstack/server-sdk/pseudonymization` makes from random bits only.
 *
 * @param prefix - The prefix before `_`, such as `psn` for a pseudonym.
 * @returns The zod string schema that accepts exactly such ids.
 */
export function idSchema(prefix: string): z.ZodString {
  return z.string().regex(new RegExp(`^${prefix}_[0-9a-hjkmnp-tv-z]{26}$`, "u"), `must be a ${prefix}_ id.`);
}
