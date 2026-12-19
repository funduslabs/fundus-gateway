import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IToolCallDecision } from "./IToolCallDecision.ts";

/** A tool call that ends before its forward: the decision to record and the error the call ends with. */
export interface IToolCallRefusal {
  /** The decision to record. */
  readonly decision: IToolCallDecision;
  /** The JSON-RPC error the call ends with. */
  readonly error: IJsonRpcErrorObject;
}
