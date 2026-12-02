import { createHash } from "node:crypto";

/** Longest exposed name; some clients refuse longer ones (ADR 0002 §3.3). */
const MAX_LENGTH = 64;

/** What an exposed name may hold; some clients reject dots. */
const VALID = /^[a-zA-Z0-9_-]+$/u;

/** Characters an exposed name may not hold. */
const INVALID = /[^a-zA-Z0-9_-]/gu;

/** Hex characters of the hash appended first, and the most ever appended. */
const HASH_LENGTHS = { first: 8, last: 40 };

/** `<prefix>__<name>` when it fits as an exposed name, otherwise `undefined`. */
export function plainExposedNameOf(prefix: string, name: string): string | undefined {
  const plain = `${prefix}__${name}`;
  return plain.length <= MAX_LENGTH && VALID.test(plain) ? plain : undefined;
}

/**
 * The exposed name of a tool of a server (ADR 0002 §3.3):
 * `<prefix>__<name>`, or, when that does not fit or is taken within the
 * server, the name with invalid characters replaced by `_`, shortened, and
 * `_` plus the first 8 hex characters of the SHA-256 of the upstream name
 * appended; on a collision a longer part of the hash, and after the
 * longest a counter. The prefix holds no
 * `_`, so names of different servers of a tenant never collide.
 */
export function exposedNameOf(prefix: string, name: string, taken: ReadonlySet<string>): string {
  const plain = plainExposedNameOf(prefix, name);
  if (plain !== undefined && !taken.has(plain)) return plain;
  const hash = createHash("sha256").update(name).digest("hex");
  const base = `${prefix}__${name.replaceAll(INVALID, "_")}`;
  for (let length = HASH_LENGTHS.first; length <= HASH_LENGTHS.last; length += 4) {
    const suffix = `_${hash.slice(0, length)}`;
    const candidate = `${base.slice(0, MAX_LENGTH - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  // Every hash length is taken by other names: a counter after the shortest one is free sooner or later.
  for (let counter = 2; ; counter += 1) {
    const suffix = `_${hash.slice(0, HASH_LENGTHS.first)}_${counter}`;
    const candidate = `${base.slice(0, MAX_LENGTH - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}
