/**
 * The key of the kind of a principal in `console.principal`.
 * @param type The type of the principal.
 * @returns The key of its kind.
 */
export function principalKindOf(type: string): string {
  return type === "team" ? "team" : type === "service_account" ? "serviceAccount" : "user";
}
