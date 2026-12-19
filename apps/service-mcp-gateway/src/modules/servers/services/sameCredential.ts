import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";

/**
 * Whether two configurations are the same, so nothing is written. A stored
 * secret given again is always written: its ciphertext differs each time,
 * and the value is never compared.
 *
 * @param left - The configuration stored, undefined when there is none.
 * @param right - The configuration requested, `null` to remove it.
 * @returns True when both are absent, or both hold no stored secret and the same reference and injection.
 */
export function sameCredential(
  left: IServerCredential | undefined,
  right: IServerCredential | null,
): boolean {
  if (left === undefined || right === null) return left === undefined && right === null;
  return (
    right.ciphertext === null &&
    left.ciphertext === null &&
    left.reference === right.reference &&
    left.injection === right.injection &&
    left.headerName === right.headerName
  );
}
