import { createHash } from "node:crypto";
import canonicalize from "canonicalize";

/** Members of a definition that are cache hints, not part of what the model sees or sends (ADR 0002 §4.2). */
const CACHE_HINTS: readonly string[] = ["ttlMs", "cacheScope"];

/**
 * The pinned hash of a tool definition (ADR 0013 §1): SHA-256, lowercase
 * hex, over the canonical JSON (RFC 8785) of every member the server listed
 * except the cache hints. Nothing else is normalised: a change of
 * whitespace, Unicode form or letter case is a change.
 */
export function definitionHashOf(definition: Readonly<Record<string, unknown>>): string {
  const pinned = Object.fromEntries(
    Object.entries(definition).filter(([member]) => !CACHE_HINTS.includes(member)),
  );
  const canonical = canonicalize(pinned);
  if (canonical === undefined) throw new Error("A tool definition has no canonical form.");
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
