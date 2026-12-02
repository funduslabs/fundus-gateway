/**
 * The rules of a virtual server the console checks before it saves, the
 * same the service enforces (`/v1/virtual-servers`): the service stays the
 * one that decides.
 */
export const virtualServerRules = {
  /** The slug: the path segment of the MCP URL, unique in the tenant and immutable. */
  slugPattern: /^[a-z][a-z0-9-]{0,62}$/u,
  /** The longest name. */
  maxNameLength: 100,
  /** The longest description. */
  maxDescriptionLength: 1000,
  /** The most tools one virtual server selects. */
  maxTools: 500,
} as const;

/**
 * A slug proposed for a name: lower case ASCII letters, digits and dashes,
 * starting with a letter, at most 63 characters; empty when the name has
 * no letter to start with.
 */
export function slugFromName(name: string): string {
  return name
    .normalize("NFKD")
    .replaceAll(/[̀-ͯ]/gu, "")
    .toLowerCase()
    .replaceAll("ß", "ss")
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replace(/^[^a-z]+/u, "")
    .slice(0, 63)
    .replace(/-+$/u, "");
}

/** The MCP URL clients connect to: `https://<tenant-host>/api/mcp-gateway/mcp/<slug>` (ADR G-0012 §7.2). */
export function mcpUrlOf(tenantOrigin: string, slug: string): string {
  return `${tenantOrigin}/api/mcp-gateway/mcp/${encodeURIComponent(slug)}`;
}

/** The exposed names that more than one of `tools` uses; clients could not tell those tools apart. */
export function collidingNames(tools: readonly { readonly exposedName: string }[]): ReadonlySet<string> {
  const seen = new Set<string>();
  const colliding = new Set<string>();
  for (const { exposedName } of tools) {
    if (seen.has(exposedName)) colliding.add(exposedName);
    seen.add(exposedName);
  }
  return colliding;
}
