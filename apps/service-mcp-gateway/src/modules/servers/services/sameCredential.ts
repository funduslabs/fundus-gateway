import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";

/**
 * Whether two configurations are the same, so nothing is written.
 *
 * @param left - The configuration stored, undefined when there is none.
 * @param right - The configuration requested, `null` to remove it.
 * @returns True when both are absent, or both hold the same reference and injection.
 */
export function sameCredential(
  left: IServerCredential | undefined,
  right: IServerCredential | null,
): boolean {
  if (left === undefined || right === null) return left === undefined && right === null;
  return (
    left.reference === right.reference &&
    left.injection === right.injection &&
    left.headerName === right.headerName
  );
}
