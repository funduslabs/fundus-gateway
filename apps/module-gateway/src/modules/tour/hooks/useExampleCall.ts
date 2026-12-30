import { usePlatform, useUsage } from "@fundusstack/module-sdk";
import { type UseMutationResult, useMutation } from "@tanstack/react-query";
import { EXAMPLE_CALL } from "../constants/EXAMPLE_CALL.ts";
import { MCP_PROTOCOL_VERSION } from "../constants/MCP_PROTOCOL_VERSION.ts";
import { TOUR_CALL_FLOW } from "../constants/TOUR_CALL_FLOW.ts";
import type { IToolAnswer } from "../interfaces/IToolAnswer.ts";
import { toolAnswerOf } from "../services/toolAnswerOf.ts";

/** The message of the example call, as every MCP client sends it. */
function messageOf(): string {
  return JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: EXAMPLE_CALL.tool,
      arguments: EXAMPLE_CALL.arguments,
      _meta: {
        "io.modelcontextprotocol/protocolVersion": MCP_PROTOCOL_VERSION,
        "io.modelcontextprotocol/clientCapabilities": {},
      },
    },
  });
}

/**
 * Makes the example call from the browser: one `tools/call` to the MCP
 * endpoint of the virtual server, with the person's session. It is the
 * endpoint and the call path of every MCP client, so grants, approvals,
 * kill switches and the audit log apply to it unchanged. Its usage events
 * say that a call was made and whether it was answered, never which one.
 * @returns The mutation, which takes the path of the endpoint (`mcpPath`) and answers with what came of the call.
 */
export function useExampleCall(): UseMutationResult<IToolAnswer, Error, string, number> {
  const { fetch } = usePlatform();
  const { reportAction } = useUsage();
  return useMutation({
    mutationFn: async (mcpPath) => {
      const response = await fetch(mcpPath, {
        method: "POST",
        headers: {
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
          "mcp-protocol-version": MCP_PROTOCOL_VERSION,
          "mcp-method": "tools/call",
          "mcp-name": EXAMPLE_CALL.tool,
        },
        body: messageOf(),
      });
      return toolAnswerOf(await response.text());
    },
    onMutate: () => {
      reportAction({ name: "flow_started", flow: TOUR_CALL_FLOW });
      return performance.now();
    },
    onSuccess: ({ kind }, _mcpPath, startedAt) => {
      if (kind === "answered")
        reportAction({
          name: "flow_succeeded",
          flow: TOUR_CALL_FLOW,
          durationMs: performance.now() - startedAt,
        });
      else reportAction({ name: "flow_failed", flow: TOUR_CALL_FLOW, error: {} });
    },
    onError: (error) => reportAction({ name: "flow_failed", flow: TOUR_CALL_FLOW, error }),
  });
}
