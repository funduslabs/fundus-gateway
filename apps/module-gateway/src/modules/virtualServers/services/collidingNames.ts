/**
 * The exposed names that more than one of `tools` uses; clients could not tell those tools apart.
 * @param tools The selected tools.
 * @returns The names used more than once.
 */
export function collidingNames(tools: readonly { readonly exposedName: string }[]): ReadonlySet<string> {
  const seen = new Set<string>();
  const colliding = new Set<string>();
  for (const { exposedName } of tools) {
    if (seen.has(exposedName)) colliding.add(exposedName);
    seen.add(exposedName);
  }
  return colliding;
}
