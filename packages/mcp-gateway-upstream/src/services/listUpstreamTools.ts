import { err, type IResult, ok } from "@fundusstack/core";
import type { IExchangeBudget } from "../interfaces/IExchangeBudget.ts";
import type { IListUpstreamToolsArgs } from "../interfaces/IListUpstreamToolsArgs.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import type { IUpstreamTool } from "../interfaces/IUpstreamTool.ts";
import { listToolsResultSchema } from "../schemas/listToolsResultSchema.ts";
import { upstreamToolSchema } from "../schemas/upstreamToolSchema.ts";
import { exchangeWithServer } from "./exchangeWithServer.ts";
import { upstreamError } from "./upstreamError.ts";
import { upstreamLimitsOf } from "./upstreamLimitsOf.ts";
import { upstreamMetaOf } from "./upstreamMetaOf.ts";

/** Whether a value is a list of tools as `upstreamToolSchema` accepts them, checked without copying them. */
function isToolList(value: unknown): value is readonly IUpstreamTool[] {
  return Array.isArray(value) && value.every((tool) => upstreamToolSchema.safeParse(tool).success);
}

/**
 * Whether a page lists a tool twice, or one an earlier page listed.
 *
 * @param listed - The tools of the page.
 * @param names - The names of the tools of the earlier pages.
 * @returns Whether a name repeats.
 */
function hasRepeatedName(listed: readonly IUpstreamTool[], names: ReadonlySet<string>): boolean {
  const seen = new Set(names);
  for (const tool of listed) {
    if (seen.has(tool.name)) return true;
    seen.add(tool.name);
  }
  return false;
}

/**
 * The tools and the next cursor of one page of `tools/list`.
 *
 * @param outcome - The answer of the page.
 * @param names - The names of the tools of the earlier pages.
 * @returns The tools as sent and the cursor of the next page, or the upstream error of a malformed page.
 */
function readToolPage(
  outcome: IUpstreamOutcome,
  names: ReadonlySet<string>,
): IResult<
  { readonly tools: readonly IUpstreamTool[]; readonly nextCursor: string | undefined },
  IUpstreamError
> {
  if (outcome.error !== undefined) {
    // The upstream message is not kept: it may repeat a rejected credential.
    return err(
      upstreamError({
        code: "upstream_rpc_error",
        detail: "The upstream server refused to list its tools.",
        details: { code: outcome.error.code },
      }),
    );
  }
  const result = listToolsResultSchema.safeParse(outcome.result);
  // The decoded tools as sent, not zod's copies: parsing drops an own `__proto__` member, and the
  // pinned hash covers every member.
  const listed = outcome.result["tools"];
  if (!result.success || !isToolList(listed)) {
    return err(
      upstreamError({
        code: "upstream_protocol_error",
        detail: "The upstream server's tool list is malformed.",
      }),
    );
  }
  if (hasRepeatedName(listed, names)) {
    return err(
      upstreamError({ code: "upstream_protocol_error", detail: "The upstream server lists a tool twice." }),
    );
  }
  return ok({ tools: listed, nextCursor: result.data.nextCursor });
}

/**
 * One page of `tools/list`.
 *
 * @param args - The client's input, its closing signal, the server and the caller's context.
 * @param cursor - The cursor of the page; `undefined` for the first.
 * @param budget - What the list may still read, and what it has read.
 * @returns The answer of the page, or its upstream error.
 */
function exchangeToolPage(
  args: IListUpstreamToolsArgs,
  cursor: string | undefined,
  budget: IExchangeBudget,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  return exchangeWithServer({
    client: args.client,
    closing: args.closing,
    server: args.server,
    method: "tools/list",
    params: { ...(cursor === undefined ? {} : { cursor }), _meta: upstreamMetaOf(args.client.clientInfo) },
    options: args.options,
    budget,
  });
}

/**
 * Every tool of the server: all pages of a fresh `tools/list`, nothing
 * cached. Every page counts against one response size limit, received and
 * decoded, so a long list cannot exhaust memory.
 *
 * @param args - The client's input, its closing signal, the most pages, the server and the caller's context.
 * @returns The tools, or the upstream error of a page, a repeated cursor or too many pages.
 */
export async function listUpstreamTools(
  args: IListUpstreamToolsArgs,
): Promise<IResult<readonly IUpstreamTool[], IUpstreamError>> {
  const tools: IUpstreamTool[] = [];
  const names = new Set<string>();
  const cursors = new Set<string>();
  let cursor: string | undefined;
  const limits = upstreamLimitsOf(args.server, args.client);
  if (!limits.isOk) return limits;
  const limit = limits.value.maxResponseBytes;
  const used = { bytes: 0 };
  for (let page = 0; page < args.maxPages; page += 1) {
    const exchanged = await exchangeToolPage(args, cursor, { remaining: limit - used.bytes, used });
    if (!exchanged.isOk) return exchanged;
    const read = readToolPage(exchanged.value, names);
    if (!read.isOk) return read;
    for (const tool of read.value.tools) {
      names.add(tool.name);
      tools.push(tool);
    }
    cursor = read.value.nextCursor;
    if (cursor === undefined) return ok(tools);
    if (cursors.has(cursor)) {
      return err(
        upstreamError({ code: "upstream_protocol_error", detail: "The upstream server repeats a cursor." }),
      );
    }
    cursors.add(cursor);
  }
  return err(
    upstreamError({
      code: "upstream_protocol_error",
      detail: `The upstream server's tool list has more than ${args.maxPages} pages.`,
    }),
  );
}
