import { maxExposedNameLength } from "../constants/maxExposedNameLength.ts";

/** What an exposed name may hold; some clients reject dots. */
const VALID = /^[a-zA-Z0-9_-]+$/u;

/** `<prefix>__<name>` when it fits as an exposed name, otherwise `undefined`. */
export function plainExposedNameOf(prefix: string, name: string): string | undefined {
  const plain = `${prefix}__${name}`;
  return plain.length <= maxExposedNameLength && VALID.test(plain) ? plain : undefined;
}
