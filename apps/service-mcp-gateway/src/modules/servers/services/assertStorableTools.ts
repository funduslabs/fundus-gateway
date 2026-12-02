import type { UpstreamTool } from "@funduslabs/mcp-gateway-upstream";
import { isUnstorableText } from "../../../shared/text/isUnstorableText.ts";
import { discoveryFailed } from "../discoveryFailed.ts";

/** Most bytes of a tool's upstream name: it is a key of a unique index. */
const MAX_NAME_BYTES = 512;

/** Whether a decoded JSON value holds, in a key or a string, what `jsonb` refuses. */
function holdsUnstorable(value: unknown): boolean {
  if (typeof value === "string") return isUnstorableText(value);
  if (Array.isArray(value)) return value.some(holdsUnstorable);
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).some(([key, member]) => isUnstorableText(key) || holdsUnstorable(member));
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
