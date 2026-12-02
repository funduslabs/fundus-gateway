import type { UpstreamTool } from "@funduslabs/mcp-gateway-upstream";
import { discoveryFailed } from "../discoveryFailed.ts";

/** Most bytes of a tool's upstream name: it is a key of a unique index. */
const MAX_NAME_BYTES = 512;

/**
 * Fails with `422` `discovery_failed` (`upstream_tool_unstorable`) when a
 * discovered definition cannot be stored as it was listed: a name longer
 * than an index key may be, or a NUL character, which `jsonb` refuses.
 * Checked before the write transaction, so such a definition never reaches
 * a failing statement whose error would carry it.
 */
export function assertStorableTools(tools: readonly UpstreamTool[]): void {
  for (const tool of tools) {
    if (Buffer.byteLength(tool.name, "utf8") > MAX_NAME_BYTES || JSON.stringify(tool).includes("\\u0000")) {
      throw discoveryFailed("upstream_tool_unstorable");
    }
  }
}
