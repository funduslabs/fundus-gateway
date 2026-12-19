import type { ServerCredential } from "../../../interfaces/ServerCredential.ts";

/**
 * Whether two configurations are the same, so nothing is written. A stored
 * secret given again is always written: its ciphertext differs each time,
 * and the value is never compared.
 */
export function sameCredential(left: ServerCredential | undefined, right: ServerCredential | null): boolean {
  if (left === undefined || right === null) return left === undefined && right === null;
  return (
    right.ciphertext === null &&
    left.ciphertext === null &&
    left.reference === right.reference &&
    left.injection === right.injection &&
    left.headerName === right.headerName
  );
}
