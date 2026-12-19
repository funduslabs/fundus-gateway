/** A header value with an authorization scheme: `<scheme> <credentials>`, as `Bearer`, `Basic` or `Token`. */
const SCHEMED_VALUE = /^[A-Za-z][A-Za-z0-9!#$%&'*+.^_`|~-]* +(\S.*)$/u;

/**
 * The secrets credential headers carry, as they could come back in an
 * upstream answer: each header value and, for one with an authorization
 * scheme (in any case), its credentials without the scheme.
 *
 * @param headers - The credential headers by name.
 * @returns The distinct non-empty secrets.
 */
export function echoesOf(headers: Readonly<Record<string, string>>): string[] {
  const secrets = Object.values(headers).flatMap((value) => {
    const credentials = SCHEMED_VALUE.exec(value)?.[1];
    return credentials === undefined ? [value] : [value, credentials];
  });
  return [...new Set(secrets.filter((secret) => secret !== ""))];
}
