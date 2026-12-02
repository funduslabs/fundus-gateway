import { randomUUID } from "node:crypto";
import type { Agent } from "node:http";
import type { Socket } from "node:net";
import type { AddressGuard } from "@funduslabs/server";
import { buildUpstreamHeaders } from "./buildUpstreamHeaders.ts";
import { checkUpstreamUrl } from "./checkUpstreamUrl.ts";
import { exchangeJsonRpc } from "./exchangeJsonRpc.ts";
import type { ToolCall } from "./interfaces/ToolCall.ts";
import type { UpstreamClient } from "./interfaces/UpstreamClient.ts";
import type { UpstreamClientInput } from "./interfaces/UpstreamClientInput.ts";
import type { UpstreamLimits } from "./interfaces/UpstreamLimits.ts";
import type { UpstreamOutcome } from "./interfaces/UpstreamOutcome.ts";
import type { UpstreamRequestOptions } from "./interfaces/UpstreamRequestOptions.ts";
import type { UpstreamServer } from "./interfaces/UpstreamServer.ts";
import type { UpstreamTool } from "./interfaces/UpstreamTool.ts";
import { protocolVersion } from "./protocolVersion.ts";
import { listToolsResultSchema } from "./schemas/listToolsResultSchema.ts";
import { upstreamError } from "./upstreamError.ts";

/** Checked agents of one guard. */
interface Agents {
  readonly guard: AddressGuard;
  readonly http: Agent;
  readonly https: Agent;
}

/**
 * The gateway's client for upstream MCP servers: MCP 2026-07-28 over
 * Streamable HTTP to remote servers (ADR 0002 §6, §7). Every request is
 * built from its input, never copied from a client's request; every
 * connection is checked by the current address guard on the exact address
 * dialled, and pooled connections are dropped when the guard changes.
 */
export function createUpstreamClient(input: UpstreamClientInput): UpstreamClient {
  const maxPages = input.maxPages ?? 100;
  let agents: Agents | undefined;

  const agentsOf = (guard: AddressGuard): Agents => {
    if (agents?.guard === guard) return agents;
    if (agents !== undefined) retire(agents);
    agents = {
      guard,
      http: guard.createAgent({ protocol: "http:", keepAlive: true }),
      https: guard.createAgent({ protocol: "https:", keepAlive: true }),
    };
    return agents;
  };

  const limitsOf = (server: UpstreamServer): UpstreamLimits => ({
    timeoutMs: Math.min(server.limits?.timeoutMs ?? input.defaults.timeoutMs, input.maxima.timeoutMs),
    maxResponseBytes: Math.min(
      server.limits?.maxResponseBytes ?? input.defaults.maxResponseBytes,
      input.maxima.maxResponseBytes,
    ),
  });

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
  ): Promise<UpstreamOutcome> => {
    const url = checkUpstreamUrl(server.url, input.allowHttp === true);
    const headers = buildUpstreamHeaders({
      method,
      ...(call === undefined ? {} : { name: call.name }),
      ...(call?.paramHeaders === undefined ? {} : { paramHeaders: call.paramHeaders }),
      ...(options.headers === undefined ? {} : { credentialHeaders: options.headers }),
      ...(options.trace === undefined ? {} : { trace: options.trace }),
    });
    const guard = await input.guard();
    const current = agentsOf(guard);
    return await exchangeJsonRpc({
      url,
      guard,
      agentOf: (protocol) => (protocol === "https:" ? current.https : current.http),
      headers,
      message: { id: randomUUID(), method, params },
      limits: limitsOf(server),
      ...(options.signal === undefined ? {} : { signal: options.signal }),
      ...(call?.onProgress === undefined ? {} : { onProgress: call.onProgress }),
    });
  };

  return {
    async listTools(server, options = {}) {
      const tools: UpstreamTool[] = [];
      const names = new Set<string>();
      const cursors = new Set<string>();
      let cursor: string | undefined;
      for (let page = 0; page < maxPages; page += 1) {
        const outcome = await exchange(
          server,
          "tools/list",
          { ...(cursor === undefined ? {} : { cursor }), _meta: meta() },
          options,
        );
        if (outcome.error !== undefined) {
          throw upstreamError("upstream_rpc_error", "The upstream server refused to list its tools.", {
            code: outcome.error.code,
            message: outcome.error.message,
          });
        }
        const result = listToolsResultSchema.safeParse(outcome.result);
        if (!result.success) {
          throw upstreamError("upstream_protocol_error", "The upstream server's tool list is malformed.");
        }
        for (const tool of result.data.tools) {
          if (names.has(tool.name)) {
            throw upstreamError(
              "upstream_protocol_error",
              `The upstream server lists the tool ${tool.name} twice.`,
            );
          }
          names.add(tool.name);
          tools.push(tool);
        }
        cursor = result.data.nextCursor;
        if (cursor === undefined) return tools;
        if (cursors.has(cursor))
          throw upstreamError("upstream_protocol_error", "The upstream server repeats a cursor.");
        cursors.add(cursor);
      }
      throw upstreamError(
        "upstream_protocol_error",
        `The upstream server's tool list has more than ${maxPages} pages.`,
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

    close() {
      if (agents !== undefined) {
        agents.http.destroy();
        agents.https.destroy();
        agents = undefined;
      }
    },
  };
}

/** Stops pooling on a guard's agents: idle sockets close now, busy ones when their request ends. */
function retire(old: Agents): void {
  for (const agent of [old.http, old.https]) {
    agent.on("free", (socket: Socket) => socket.destroy());
    for (const sockets of Object.values(agent.freeSockets))
      for (const socket of sockets ?? []) socket.destroy();
  }
}
