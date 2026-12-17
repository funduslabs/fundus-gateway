import { randomUUID } from "node:crypto";
import type { Agent } from "node:http";
import type { Socket } from "node:net";
import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { AddressGuard } from "@fundusstack/server";
import { buildUpstreamHeaders } from "./buildUpstreamHeaders.ts";
import { checkUpstreamUrl } from "./checkUpstreamUrl.ts";
import { exchangeJsonRpc } from "./exchangeJsonRpc.ts";
import type { ExchangeBudget } from "./interfaces/ExchangeBudget.ts";
import type { ToolCall } from "./interfaces/ToolCall.ts";
import type { UpstreamClient } from "./interfaces/UpstreamClient.ts";
import type { UpstreamClientInput } from "./interfaces/UpstreamClientInput.ts";
import type { UpstreamConnection } from "./interfaces/UpstreamConnection.ts";
import type { UpstreamError } from "./interfaces/UpstreamError.ts";
import type { UpstreamLimits } from "./interfaces/UpstreamLimits.ts";
import type { UpstreamOutcome } from "./interfaces/UpstreamOutcome.ts";
import type { UpstreamRequestOptions } from "./interfaces/UpstreamRequestOptions.ts";
import type { UpstreamServer } from "./interfaces/UpstreamServer.ts";
import type { UpstreamTool } from "./interfaces/UpstreamTool.ts";
import { protocolVersion } from "./protocolVersion.ts";
import { listToolsResultSchema } from "./schemas/listToolsResultSchema.ts";
import { upstreamError } from "./upstreamError.ts";

/** The longest delay a Node.js timer holds. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/** Checked agents of one guard, per connection scope. */
interface Pools {
  readonly guard: AddressGuard;
  readonly byScope: Map<string, { readonly http: Agent; readonly https: Agent }>;
}

/**
 * The gateway's client for upstream MCP servers: MCP 2026-07-28 over
 * Streamable HTTP to remote servers. Every request is
 * built from its input, never copied from a client's request; every
 * connection is checked by the current address guard on the exact address
 * dialled. Pooled connections are kept per connection scope (a tenant never
 * reuses another's connection) and dropped when the guard changes.
 * Defaults or maxima that are not positive or that a timer cannot hold are
 * `internal`.
 */
export function createUpstreamClient(input: UpstreamClientInput): IResult<UpstreamClient, UpstreamError> {
  const maxPages = input.maxPages ?? 100;
  for (const limits of [input.defaults, input.maxima]) {
    const checked = checkLimits(limits);
    if (!checked.isOk) return checked;
  }
  const closing = new AbortController();
  const retired = new Set<Agent>();
  let pools: Pools | undefined;

  const switchTo = (guard: AddressGuard): Pools => {
    if (pools?.guard === guard) return pools;
    if (pools !== undefined) retire(pools, guard, retired);
    pools = { guard, byScope: new Map() };
    return pools;
  };

  /** The current guard; `input.guard` may still reject, e.g. on abort, which its caller maps. */
  const guardOf = async (signal: AbortSignal): Promise<IResult<AddressGuard, UpstreamError>> => {
    const current = await input.guard(signal);
    if (current.isOk) return current;
    return err(
      upstreamError(
        "upstream_guard_unavailable",
        "The addresses of the gateway's own infrastructure are not known yet.",
        undefined,
        current.error,
      ),
    );
  };

  const agentOf = (guard: AddressGuard, scope: string, protocol: string): IResult<Agent, UpstreamError> => {
    if (closing.signal.aborted)
      return err(upstreamError("upstream_cancelled", "The upstream client is closed."));
    const current = switchTo(guard);
    let agents = current.byScope.get(scope);
    if (agents === undefined) {
      agents = {
        http: guard.createAgent({ protocol: "http:", keepAlive: true }),
        https: guard.createAgent({ protocol: "https:", keepAlive: true }),
      };
      current.byScope.set(scope, agents);
    }
    return ok(protocol === "https:" ? agents.https : agents.http);
  };

  const limitsOf = (server: UpstreamServer): IResult<UpstreamLimits, UpstreamError> => {
    const limits = {
      timeoutMs: Math.min(server.limits?.timeoutMs ?? input.defaults.timeoutMs, input.maxima.timeoutMs),
      maxResponseBytes: Math.min(
        server.limits?.maxResponseBytes ?? input.defaults.maxResponseBytes,
        input.maxima.maxResponseBytes,
      ),
    };
    return checkLimits(limits);
  };

  const meta = (call?: ToolCall): Record<string, unknown> => ({
    "io.modelcontextprotocol/protocolVersion": protocolVersion,
    "io.modelcontextprotocol/clientInfo": { name: input.clientInfo.name, version: input.clientInfo.version },
    "io.modelcontextprotocol/clientCapabilities": call?.clientCapabilities ?? {},
    ...(call?.progressToken === undefined ? {} : { progressToken: call.progressToken }),
  });

  const exchange = async (
    server: UpstreamServer,
    method: string,
    params: Record<string, unknown>,
    options: UpstreamRequestOptions,
    call?: ToolCall,
    budget?: ExchangeBudget,
  ): Promise<IResult<UpstreamOutcome, UpstreamError>> => {
    const url = checkUpstreamUrl(server.url, input.allowHttp === true);
    if (!url.isOk) return url;
    const limits = limitsOf(server);
    if (!limits.isOk) return limits;
    const headers = buildUpstreamHeaders({
      method,
      ...(call === undefined ? {} : { name: call.name }),
      ...(call?.paramHeaders === undefined ? {} : { paramHeaders: call.paramHeaders }),
      ...(options.headers === undefined ? {} : { credentialHeaders: options.headers }),
      ...(options.trace === undefined ? {} : { trace: options.trace }),
    });
    if (!headers.isOk) return headers;
    // Closing the client cancels every request it still runs.
    const signal =
      options.signal === undefined ? closing.signal : AbortSignal.any([options.signal, closing.signal]);
    return await exchangeJsonRpc({
      url: url.value,
      connectionOf: async (protocol, hopSignal): Promise<IResult<UpstreamConnection, UpstreamError>> => {
        const guard = await guardOf(hopSignal);
        if (!guard.isOk) return guard;
        const agent = agentOf(guard.value, server.connectionScope, protocol);
        if (!agent.isOk) return agent;
        return ok({ guard: guard.value, agent: agent.value });
      },
      headers: headers.value,
      message: { id: randomUUID(), method, params },
      limits: limits.value,
      signal,
      ...(budget === undefined ? {} : { budget }),
      ...(call?.progressToken === undefined ? {} : { progressToken: call.progressToken }),
      ...(call?.onProgress === undefined ? {} : { onProgress: call.onProgress }),
    });
  };

  return ok({
    async listTools(server, options = {}) {
      const tools: UpstreamTool[] = [];
      const names = new Set<string>();
      const cursors = new Set<string>();
      let cursor: string | undefined;
      // Every page counts against one response size limit, received and decoded, so a long list cannot exhaust memory.
      const limits = limitsOf(server);
      if (!limits.isOk) return limits;
      const limit = limits.value.maxResponseBytes;
      const used = { received: 0, decoded: 0 };
      for (let page = 0; page < maxPages; page += 1) {
        const exchanged = await exchange(
          server,
          "tools/list",
          { ...(cursor === undefined ? {} : { cursor }), _meta: meta() },
          options,
          undefined,
          { remaining: { received: limit - used.received, decoded: limit - used.decoded }, used },
        );
        if (!exchanged.isOk) return exchanged;
        const outcome = exchanged.value;
        if (outcome.error !== undefined) {
          // The upstream message is not kept: it may repeat a rejected credential.
          return err(
            upstreamError("upstream_rpc_error", "The upstream server refused to list its tools.", {
              code: outcome.error.code,
            }),
          );
        }
        const result = listToolsResultSchema.safeParse(outcome.result);
        if (!result.success) {
          return err(
            upstreamError("upstream_protocol_error", "The upstream server's tool list is malformed."),
          );
        }
        // The decoded tools as sent, not zod's copies: parsing drops an own `__proto__` member, and the
        // pinned hash covers every member.
        const listed = (outcome.result as { readonly tools: readonly UpstreamTool[] }).tools;
        for (const tool of listed) {
          if (names.has(tool.name)) {
            return err(upstreamError("upstream_protocol_error", "The upstream server lists a tool twice."));
          }
          names.add(tool.name);
          tools.push(tool);
        }
        cursor = result.data.nextCursor;
        if (cursor === undefined) return ok(tools);
        if (cursors.has(cursor)) {
          return err(upstreamError("upstream_protocol_error", "The upstream server repeats a cursor."));
        }
        cursors.add(cursor);
      }
      return err(
        upstreamError(
          "upstream_protocol_error",
          `The upstream server's tool list has more than ${maxPages} pages.`,
        ),
      );
    },

    async callTool(server, call, options = {}) {
      const params: Record<string, unknown> = {
        name: call.name,
        ...(call.arguments === undefined ? {} : { arguments: call.arguments }),
        ...(call.requestState === undefined ? {} : { requestState: call.requestState }),
        ...(call.inputResponses === undefined ? {} : { inputResponses: call.inputResponses }),
        _meta: meta(call),
      };
      return await exchange(server, "tools/call", params, options, call);
    },

    async refreshConnections() {
      if (closing.signal.aborted) return ok(undefined);
      // The guard may reject instead of returning its failure.
      const guard = await attempt(() => guardOf(closing.signal));
      if (!guard.isOk) {
        return err(
          upstreamError(
            "upstream_guard_unavailable",
            "The addresses of the gateway's own infrastructure are not known yet.",
            undefined,
            guard.error,
          ),
        );
      }
      if (!guard.value.isOk) return guard.value;
      switchTo(guard.value.value);
      return ok(undefined);
    },

    close() {
      closing.abort(new Error("The upstream client is closed."));
      for (const { http, https } of pools?.byScope.values() ?? []) {
        http.destroy();
        https.destroy();
      }
      for (const agent of retired) agent.destroy();
      retired.clear();
      pools = undefined;
    },
  });
}

/**
 * Stops pooling on the agents of a superseded guard. Idle sockets close
 * now, busy ones when their request ends. A socket still connecting may be
 * resolving under the old guard, and an open one may reach an address the
 * new guard refuses; both are closed at once.
 */
function retire(old: Pools, guard: AddressGuard, retired: Set<Agent>): void {
  for (const { http, https } of old.byScope.values()) {
    for (const agent of [http, https]) {
      agent.on("free", (socket: Socket) => socket.destroy());
      for (const sockets of Object.values(agent.freeSockets))
        for (const socket of sockets ?? []) socket.destroy();
      for (const sockets of Object.values(agent.sockets)) {
        for (const socket of sockets ?? []) {
          const address = socket.remoteAddress;
          if (socket.connecting || address === undefined || guard.isForbidden(address)) socket.destroy();
        }
      }
      if (Object.keys(agent.sockets).length === 0) {
        agent.destroy();
        continue;
      }
      // Kept for `close` until its last busy socket is free.
      retired.add(agent);
      agent.on("free", () => {
        if (Object.keys(agent.sockets).length === 0) retired.delete(agent);
      });
    }
  }
}

/** The limits, or `internal` for limits that are not positive or that a timer cannot hold. */
function checkLimits(limits: UpstreamLimits): IResult<UpstreamLimits, UpstreamError> {
  if (!(Number.isInteger(limits.timeoutMs) && limits.timeoutMs > 0 && limits.timeoutMs <= MAX_TIMER_MS)) {
    return err(upstreamError("internal", `timeoutMs must be an integer between 1 and ${MAX_TIMER_MS}.`));
  }
  if (!(Number.isInteger(limits.maxResponseBytes) && limits.maxResponseBytes > 0)) {
    return err(upstreamError("internal", "maxResponseBytes must be a positive integer."));
  }
  return ok(limits);
}
