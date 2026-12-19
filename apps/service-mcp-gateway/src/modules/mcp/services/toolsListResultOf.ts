import { DISCOVERY_TTL_MS } from "../constants/DISCOVERY_TTL_MS.ts";
import { META_KEYS } from "../constants/META_KEYS.ts";
import type { IListedToolRow } from "../interfaces/IListedToolRow.ts";
import { toolsCursorOf } from "./toolsCursorOf.ts";

/** Members of a listed definition that are cache hints of the upstream list, not part of the tool. */
const CACHE_HINTS: readonly string[] = ["ttlMs", "cacheScope"];

/**
 * The result of a `tools/list` page: the tools read again for the page
 * that still qualify, under their exposed names and without the upstream
 * list's cache hints; the cursor after the planned page's last tool when
 * more follow; a `private` `ttlMs` that ends no later than the check
 * interval or the time its servers still vouch for the listed tools; and
 * the servers left out as unavailable.
 *
 * @param input - The rows read again for the page, the planned page, whether more tools follow, the unavailable
 *   servers and the check interval in milliseconds.
 * @returns The result of the page.
 */
export function toolsListResultOf(input: {
  readonly listed: readonly IListedToolRow[];
  readonly page: readonly IListedToolRow[];
  readonly hasMore: boolean;
  readonly unavailable: ReadonlyMap<string, { readonly prefix: string; readonly name: string }>;
  readonly intervalMs: number;
}): Readonly<Record<string, unknown>> {
  const { tools, ttlMs } = toolsOf(input.listed, Math.min(DISCOVERY_TTL_MS, input.intervalMs));
  // The last tool of the planned page, which the caller is admitted to, never a withheld one.
  const last = input.page.at(-1);
  const nextCursor = input.hasMore && last !== undefined ? toolsCursorOf(last.exposedName) : undefined;
  return {
    resultType: "complete",
    tools,
    ...(nextCursor === undefined ? {} : { nextCursor }),
    ttlMs,
    cacheScope: "private",
    ...unavailableMetaOf(input.unavailable),
  };
}

/**
 * The listed tools by exposed name and the time the list stays valid.
 *
 * @param listed - The rows read again for the page.
 * @param maxTtlMs - The longest the list may stay valid.
 * @returns The tools and `ttlMs`.
 */
function toolsOf(
  listed: readonly IListedToolRow[],
  maxTtlMs: number,
): { readonly tools: readonly Record<string, unknown>[]; readonly ttlMs: number } {
  const tools: Record<string, unknown>[] = [];
  let ttlMs = maxTtlMs;
  for (const row of listed.toSorted((one, other) => (one.exposedName < other.exposedName ? -1 : 1))) {
    if (row.definition === null || row.servingForMs === 0) continue;
    const tool = Object.fromEntries(
      Object.entries(row.definition).filter(([member]) => !CACHE_HINTS.includes(member)),
    );
    tools.push({ ...tool, name: row.exposedName });
    ttlMs = Math.min(ttlMs, row.servingForMs);
  }
  return { tools, ttlMs };
}

/**
 * `_meta` naming the servers whose tools were left out; none when every server is available.
 *
 * @param unavailable - The unavailable servers, by ID.
 * @returns `_meta` with `io.github.funduslabs/unavailableServers`, or nothing.
 */
function unavailableMetaOf(
  unavailable: ReadonlyMap<string, { readonly prefix: string; readonly name: string }>,
): { readonly _meta?: Readonly<Record<string, unknown>> } {
  if (unavailable.size === 0) return {};
  return {
    _meta: {
      [META_KEYS.unavailableServers]: [...unavailable.values()].map((server) => ({
        ...server,
        reason: "server_unavailable",
      })),
    },
  };
}
