import type { UpstreamTool } from "@funduslabs/mcp-gateway-upstream";
import { discoveryFailed } from "../discoveryFailed.ts";

/** Most bytes of a tool's upstream name: it is a key of a unique index. */
const MAX_NAME_BYTES = 512;

/** A surrogate without its pair, which `jsonb` refuses like NUL. */
const UNPAIRED_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u;

/** Whether a key or string holds NUL or an unpaired surrogate. */
function isUnstorable(text: string): boolean {
  return text.includes("\0") || UNPAIRED_SURROGATE.test(text);
}

/** Whether a decoded JSON value holds, in a key or a string, what `jsonb` refuses. */
function holdsUnstorable(value: unknown): boolean {
  if (typeof value === "string") return isUnstorable(value);
  if (Array.isArray(value)) return value.some(holdsUnstorable);
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).some(([key, member]) => isUnstorable(key) || holdsUnstorable(member));
  }
  return false;
}

/**
 * Fails with `422` `discovery_failed` (`upstream_tool_unstorable`) when a
 * discovered definition cannot be stored as it was listed: a name longer
 * than an index key may be, or a key or string with NUL or an unpaired
 * surrogate, which `jsonb` refuses. Checked before the write transaction,
 * so such a definition never reaches a failing statement.
 */
export function assertStorableTools(tools: readonly UpstreamTool[]): void {
  for (const tool of tools) {
    if (Buffer.byteLength(tool.name, "utf8") > MAX_NAME_BYTES || holdsUnstorable(tool)) {
      throw discoveryFailed("upstream_tool_unstorable");
    }
  }
}
