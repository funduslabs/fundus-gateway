import type { IOpenCallRecord } from "../../../interfaces/IOpenCallRecord.ts";
import type { echoesOf } from "../../../services/echoesOf.ts";
import type { IToolCallDecision } from "./IToolCallDecision.ts";
import type { IToolCallRequest } from "./IToolCallRequest.ts";
import type { IToolCredential } from "./IToolCredential.ts";

/** What the forward of an admitted tool call needs. */
export interface IToolCallForwarding {
  /** The call. */
  readonly call: IToolCallRequest;
  /** Its `in_flight` audit record. */
  readonly record: IOpenCallRecord;
  /** The decision it was admitted under. */
  readonly decision: IToolCallDecision;
  /** The credential it reaches the target system with. */
  readonly credential: IToolCredential;
  /** The `Mcp-Param-*` headers sent upstream. */
  readonly paramHeaders: Record<string, string>;
  /** The secrets an answer must not repeat. */
  readonly echoes: ReturnType<typeof echoesOf>;
}
