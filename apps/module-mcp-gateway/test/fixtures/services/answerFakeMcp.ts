import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeRecordCall } from "./fakeRecordCall.ts";

/** What the ticket system of the example company answers, shortened. */
const TICKET = {
  id: "T-2041",
  title: "Application of Jana and Timo Holthaus is stuck at Kronwede Bank",
  status: "waiting",
  priority: "high",
  description: "Kronwede Bank does not decide on O-781 because the valuation report of the house is missing.",
};

/**
 * The answer of an MCP endpoint to `tools/call`, as an event stream like the
 * gateway's: the ticket, or a refusal while a kill switch stops its server.
 * The call is recorded with the client "Console".
 * @param state The fake gateway's state.
 * @param request The request.
 * @returns The answer.
 */
export async function answerFakeMcp(state: IFakeGatewayState, request: Request): Promise<Response> {
  const { id, params } = (await request.json()) as { id: number; params: { name: string } };
  const isStopped = [...state.killSwitches.values()].some(
    ({ scope, status }) => scope === "person" && status === "active",
  );
  if (isStopped) {
    const error = { code: -31003, message: `${params.name} is stopped.`, data: { reason: "stopped" } };
    return Response.json({ jsonrpc: "2.0", id, error });
  }
  fakeRecordCall(state, "Console");
  const result = { resultType: "complete", content: [{ type: "text", text: JSON.stringify(TICKET) }] };
  const message = JSON.stringify({ jsonrpc: "2.0", id, result });
  return new Response(`: keep-alive\n\nevent: message\ndata: ${message}\n\n`, {
    headers: { "content-type": "text/event-stream" },
  });
}
