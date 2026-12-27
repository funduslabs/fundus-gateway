/**
 * A prefix proposed from a name: lower-case letters, digits and dashes, at most 20.
 * @param name The name of the server.
 * @returns The proposed prefix.
 */
export function prefixFromName(name: string): string {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replace(/^[^a-z]+/u, "")
    .slice(0, 20)
    .replace(/-+$/u, "");
}
