/**
 * A slug proposed for a name: lower case ASCII letters, digits and dashes,
 * starting with a letter, at most 63 characters; empty when the name has
 * no letter to start with.
 * @param name The name.
 * @returns The proposed slug.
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
