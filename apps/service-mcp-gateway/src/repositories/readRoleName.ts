/**
 * Reads the role name from a PostgreSQL connection URL.
 *
 * @param url - The connection URL; one that cannot be parsed throws.
 * @returns The URL's decoded user name.
 */
export function readRoleName(url: string): string {
  return decodeURIComponent(new URL(url).username);
}
