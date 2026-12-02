/**
 * The cookies of one browser at the installation's one origin: names and
 * values only, which is all the platform's session needs. A cookie set
 * with `Max-Age=0` or an expiry in the past is cleared.
 */
export class CookieJar {
  readonly #cookies = new Map<string, string>();

  /** The `Cookie` header, or `undefined` without cookies. */
  header(): string | undefined {
    if (this.#cookies.size === 0) return undefined;
    return [...this.#cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  /** Keeps the cookies of `Set-Cookie` headers. */
  store(setCookies: readonly string[]): void {
    for (const setCookie of setCookies) {
      const [pair = "", ...attributes] = setCookie.split(";").map((part) => part.trim());
      const separator = pair.indexOf("=");
      if (separator <= 0) continue;
      const name = pair.slice(0, separator);
      const cleared = attributes.some((attribute) => {
        const [key = "", value = ""] = attribute.split("=");
        if (key.toLowerCase() === "max-age") return Number(value) <= 0;
        if (key.toLowerCase() === "expires") return Date.parse(value) <= Date.now();
        return false;
      });
      if (cleared) this.#cookies.delete(name);
      else this.#cookies.set(name, pair.slice(separator + 1));
    }
  }
}
