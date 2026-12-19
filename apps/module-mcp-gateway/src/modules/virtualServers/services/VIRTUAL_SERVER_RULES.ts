/**
 * The rules of a virtual server the console checks before it saves, the
 * same the service enforces (`/v1/virtual-servers`): the service stays the
 * one that decides.
 */
export const VIRTUAL_SERVER_RULES = {
  /** The slug: the path segment of the MCP URL, unique in the tenant and immutable. */
  slugPattern: /^[a-z][a-z0-9-]{0,62}$/u,
  /** The longest name. */
  maxNameLength: 100,
  /** The longest description. */
  maxDescriptionLength: 1000,
  /** The most tools one virtual server selects. */
  maxTools: 500,
} as const;
