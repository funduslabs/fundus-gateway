/** A surrogate without its pair, which `jsonb` refuses like NUL. */
const UNPAIRED_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u;

/**
 * Whether a text holds NUL or an unpaired surrogate, which PostgreSQL cannot store.
 *
 * @param text - A string or key of a value to store.
 * @returns `true` when PostgreSQL would refuse the text.
 */
export function isUnstorableText(text: string): boolean {
  return text.includes("\0") || UNPAIRED_SURROGATE.test(text);
}
