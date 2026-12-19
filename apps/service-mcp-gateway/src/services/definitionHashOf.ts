import { createHash } from "node:crypto";
import canonicalize from "canonicalize";

/** Members of a definition that are cache hints, not part of what the model sees or sends. */
const CACHE_HINTS: readonly string[] = ["ttlMs", "cacheScope"];

/**
 * The pinned hash of a tool definition: SHA-256, lowercase
 * hex, over the canonical JSON (RFC 8785) of every member the server listed
 * except the cache hints. Nothing else is normalised: a change of
 * whitespace, Unicode form or letter case is a change.
 *
 * @param definition - The tool definition as the server listed it.
 * @returns The 64-character hex digest.
 */
export function definitionHashOf(definition: Readonly<Record<string, unknown>>): string {
  const pinned = Object.fromEntries(
    Object.entries(definition).filter(([member]) => !CACHE_HINTS.includes(member)),
  );
  // An object always has a canonical form; `canonicalize` gives none only for `undefined` and functions.
  const canonical = canonicalize(pinned) ?? JSON.stringify(pinned);
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
