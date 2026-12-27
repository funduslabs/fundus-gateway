import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { isUnstorableText } from "./isUnstorableText.ts";
import { discoveryFailed } from "../errors/discoveryFailed.ts";

/** Most bytes of a tool's upstream name: it is a key of a unique index. */
const MAX_NAME_BYTES = 512;

/** Most levels of nesting of a definition; its schemas may use 32. */
const MAX_DEPTH = 64;

/**
 * Whether a string or a number is one the gateway does not store or pin:
 * a string `jsonb` refuses, or a number without a canonical form.
 *
 * @param value - A decoded JSON value.
 * @returns Whether it is such a string or number; `false` for anything else.
 */
function isUnstorableScalar(value: unknown): boolean {
  if (typeof value === "string") return isUnstorableText(value);
  return typeof value === "number" && !Number.isFinite(value);
}

/**
 * Whether a decoded JSON value holds what the gateway does not store or
 * pin: in a key or a string what `jsonb` refuses, a key `__proto__` (which
 * JavaScript readers, zod among them, drop or misread), a number without a
 * canonical form (RFC 8785 refuses non-finite ones), or nesting deeper than
 * `MAX_DEPTH`. Walked without recursion, so no depth overflows the stack.
 */
function holdsUnstorable(root: unknown): boolean {
  const pending: { readonly value: unknown; readonly depth: number }[] = [{ value: root, depth: 0 }];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const { value, depth } = next;
    if (isUnstorableScalar(value)) return true;
    if (typeof value !== "object" || value === null) continue;
    if (depth >= MAX_DEPTH) return true;
    const entries = Object.entries(value);
    if (entries.some(([key]) => key === "__proto__" || isUnstorableText(key))) return true;
    for (const [, member] of entries) pending.push({ value: member, depth: depth + 1 });
  }
  return false;
}

/**
 * Fails with `422` `discovery_failed` (`upstream_tool_unstorable`) when a
 * discovered definition cannot be stored as it was listed: a name longer
 * than an index key may be, a key `__proto__`, a key or string with NUL or
 * an unpaired surrogate, which `jsonb` refuses, a number without a
 * canonical form to hash, or nesting deeper than 64 levels.
 * Checked before the write transaction, so such a definition never reaches
 * a failing statement.
 *
 * @param tools - The tools the upstream server listed.
 * @returns Ok when every tool can be stored, the `discovery_failed` error for the first that cannot.
 */
export function assertStorableTools(tools: readonly IUpstreamTool[]): IResult<void, IRequestError> {
  for (const tool of tools) {
    if (Buffer.byteLength(tool.name, "utf8") > MAX_NAME_BYTES || holdsUnstorable(tool)) {
      return err(discoveryFailed("upstream_tool_unstorable"));
    }
  }
  return ok(undefined);
}
