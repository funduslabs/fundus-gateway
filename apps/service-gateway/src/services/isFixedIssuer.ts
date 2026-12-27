/**
 * Whether a filled OAuth issuer is an `http(s)` URL the URL parser keeps
 * as written: no user info, query or fragment, no default port, and no
 * `.`, `..` or `%2e` segment the parser would resolve. The issuer is
 * compared as a string with the authorization server's metadata, so it may
 * lack the slash of a root path. The OAuth client calls `http` only on
 * loopback for development and tests.
 *
 * @param issuer - The issuer with its placeholders filled.
 * @returns `true` when parsing the issuer keeps its host and path as written.
 */
export function isFixedIssuer(issuer: string): boolean {
  const parts = /^https?:\/\/([^/?#@]+)(\/[^?#]*)?$/u.exec(issuer);
  if (parts === null || !URL.canParse(issuer)) return false;
  const url = new URL(issuer);
  return url.host === (parts[1] ?? "").toLowerCase() && url.pathname === (parts[2] ?? "/");
}
