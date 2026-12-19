import { MAX_EXPOSED_NAME_LENGTH } from "../constants/MAX_EXPOSED_NAME_LENGTH.ts";

/** What an exposed name may hold; some clients reject dots. */
const VALID = /^[a-zA-Z0-9_-]+$/u;

/** `<prefix>__<name>` when it fits as an exposed name, otherwise `undefined`. */
export function plainExposedNameOf(prefix: string, name: string): string | undefined {
  const plain = `${prefix}__${name}`;
  return plain.length <= MAX_EXPOSED_NAME_LENGTH && VALID.test(plain) ? plain : undefined;
}
