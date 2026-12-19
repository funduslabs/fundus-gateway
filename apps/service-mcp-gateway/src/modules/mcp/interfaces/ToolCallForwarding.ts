import type { OpenCallRecord } from "../../audit/interfaces/OpenCallRecord.ts";
import type { echoesOf } from "../../../services/echoesOf.ts";
import type { ToolCallDecision } from "./ToolCallDecision.ts";
import type { ToolCallRequest } from "./ToolCallRequest.ts";
import type { ToolCredential } from "./ToolCredential.ts";

/** What the forward of an admitted tool call needs. */
export interface ToolCallForwarding {
  /** The call. */
  readonly call: ToolCallRequest;
  /** Its `in_flight` audit record. */
  readonly record: OpenCallRecord;
  /** The decision it was admitted under. */
  readonly decision: ToolCallDecision;
  /** The credential it reaches the target system with. */
  readonly credential: ToolCredential;
  /** The `Mcp-Param-*` headers sent upstream. */
  readonly paramHeaders: Record<string, string>;
  /** The secrets an answer must not repeat. */
  readonly echoes: ReturnType<typeof echoesOf>;
}
