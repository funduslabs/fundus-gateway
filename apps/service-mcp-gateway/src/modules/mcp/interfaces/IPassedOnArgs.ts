import type { IOpenCallRecord } from "../../../interfaces/IOpenCallRecord.ts";
import type { IMcpStream } from "../../../interfaces/IMcpStream.ts";
import type { echoesOf } from "../../../services/echoesOf.ts";
import type { IMcpOutcome } from "./IMcpOutcome.ts";
import type { IToolCallDecision } from "./IToolCallDecision.ts";
import type { IToolCallRequest } from "./IToolCallRequest.ts";

/** What `passedOn` needs. */
export interface IPassedOnArgs {
  /** The call. */
  readonly call: IToolCallRequest;
  /** Its `in_flight` audit record. */
  readonly record: IOpenCallRecord;
  /** The decision it was admitted under. */
  readonly decision: IToolCallDecision;
  /** The secrets an answer must not repeat. */
  readonly echoes: ReturnType<typeof echoesOf>;
  /** The client's stream. */
  readonly stream: IMcpStream;
  /** The outcome of the upstream answer. */
  readonly answer: IMcpOutcome;
  /** How long the upstream server took, in milliseconds. */
  readonly upstreamDurationMs: number;
}
